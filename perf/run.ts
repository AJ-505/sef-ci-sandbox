import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { extname, join } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import type { Browser } from "playwright-core";
import { build } from "vite";
import {
	DEFAULT_BUDGET,
	checkBudget,
	describeViolations,
	resolveBudget,
} from "./budgets.ts";
import type { BudgetViolation, PerformanceBudget } from "./budgets.ts";
import { installPerfRecorder } from "./frame-recorder.ts";
import { summarize } from "./metrics.ts";
import type { FrameMetrics } from "./metrics.ts";
import { CONTROL_SCENES, DEFAULT_SCENES, findScene } from "./scenes.ts";
import type { PerfScene } from "./scenes.ts";
import { hotspots, hotspotTable, TRACE_CATEGORIES } from "./trace.ts";
import type { TraceEvent } from "./trace.ts";

const perfDirectory = fileURLToPath(new URL(".", import.meta.url));
const repositoryDirectory = fileURLToPath(new URL("..", import.meta.url));
const distDirectory = join(perfDirectory, "dist");
const resultsDirectory = join(repositoryDirectory, "perf-results");

const VIEWPORT = { width: 1440, height: 900 };
const RUNS_PER_SCENE = 3;
const WARMUP_MS = 500;
const CPU_THROTTLE_RATE = 4;
const MINIMUM_FRAMES = 30;

const CONTENT_TYPES: Record<string, string> = {
	".html": "text/html; charset=utf-8",
	".js": "text/javascript; charset=utf-8",
	".css": "text/css; charset=utf-8",
	".json": "application/json; charset=utf-8",
	".svg": "image/svg+xml",
	".woff": "font/woff",
	".woff2": "font/woff2",
	".ttf": "font/ttf",
	".png": "image/png",
	".map": "application/json; charset=utf-8",
};

interface SceneOutcome {
	name: string;
	budget: PerformanceBudget;
	runs: FrameMetrics[];
	median: FrameMetrics;
	violations: BudgetViolation[];
	passed: boolean;
	throttled: FrameMetrics | null;
	throttledViolations: BudgetViolation[];
}

interface ResultFile {
	generatedAt: string;
	mode: "normal" | "self-test";
	viewport: string;
	runsPerScene: number;
	defaultBudget: PerformanceBudget;
	scenes: SceneOutcome[];
}

async function handleRequest(
	request: IncomingMessage,
	response: ServerResponse,
): Promise<void> {
	const requestPath = decodeURIComponent(
		(request.url ?? "/").split("?")[0] ?? "/",
	);
	const relativePath =
		requestPath === "/" ? "index.html" : requestPath.replace(/^\/+/, "");
	const filePath = join(distDirectory, relativePath);

	if (!filePath.startsWith(distDirectory)) {
		response.writeHead(403).end("forbidden");
		return;
	}

	try {
		const body = await readFile(filePath);
		response.writeHead(200, {
			"content-type":
				CONTENT_TYPES[extname(filePath)] ?? "application/octet-stream",
			"cache-control": "no-store",
		});
		response.end(body);
	} catch {
		response.writeHead(404, { "content-type": "text/plain" }).end("not found");
	}
}

async function startStaticServer(): Promise<{
	url: string;
	close: () => Promise<void>;
}> {
	const server = createServer((request, response) => {
		void handleRequest(request, response);
	});
	await new Promise<void>((resolve) => {
		server.listen(0, "127.0.0.1", resolve);
	});
	const address = server.address() as AddressInfo;
	return {
		url: `http://127.0.0.1:${address.port}`,
		close: () =>
			new Promise<void>((resolve, reject) => {
				server.close((error) => (error ? reject(error) : resolve()));
			}),
	};
}

async function measureRun(
	browser: Browser,
	baseUrl: string,
	scene: PerfScene,
	throttleRate: number | null,
	tracePath: string | null = null,
): Promise<FrameMetrics> {
	const context = await browser.newContext({
		viewport: VIEWPORT,
		deviceScaleFactor: 1,
	});
	try {
		const page = await context.newPage();
		if (throttleRate !== null) {
			const session = await context.newCDPSession(page);
			await session.send("Emulation.setCPUThrottlingRate", {
				rate: throttleRate,
			});
		}
		await page.addInitScript(installPerfRecorder);
		await page.goto(`${baseUrl}?scene=${encodeURIComponent(scene.name)}`, {
			waitUntil: "load",
		});
		await page.waitForFunction(
			() =>
				window.__perfReady === true || typeof window.__perfError === "string",
			undefined,
			{ timeout: 20000 },
		);
		const sceneError = await page.evaluate(() => window.__perfError ?? null);
		if (sceneError) throw new Error(`${scene.name}: ${sceneError}`);

		await page.waitForTimeout(WARMUP_MS);
		if (tracePath) {
			await browser.startTracing(page, { path: tracePath, categories: TRACE_CATEGORIES });
		}
		await page.evaluate(() => window.__perf?.start());
		await scene.play(page);
		if (tracePath) await browser.stopTracing();
		const recording = await page.evaluate(
			() => window.__perf?.stop() ?? { frames: [], longFrames: [] },
		);
		if (recording.frames.length < MINIMUM_FRAMES) {
			throw new Error(
				`${scene.name}: recorder captured ${recording.frames.length} frames, need at least ${MINIMUM_FRAMES}`,
			);
		}
		return summarize(recording.frames, recording.longFrames);
	} finally {
		await context.close();
	}
}

function medianByP95(runs: FrameMetrics[]): FrameMetrics {
	const sorted = [...runs].sort(
		(left, right) => left.p95IntervalMs - right.p95IntervalMs,
	);
	return sorted[Math.floor(sorted.length / 2)];
}

async function traceScene(browser: Browser, baseUrl: string, scene: PerfScene): Promise<string> {
	const tracePath = join(resultsDirectory, `${scene.name}.trace.json`);
	process.stdout.write(`[perf] ${scene.name} traced run... `);
	await measureRun(browser, baseUrl, scene, null, tracePath);
	const trace = JSON.parse(await readFile(tracePath, "utf8")) as { traceEvents: TraceEvent[] };
	process.stdout.write(`saved ${tracePath}\n`);
	return hotspotTable(scene.name, hotspots(trace.traceEvents));
}

async function measureScene(
	browser: Browser,
	baseUrl: string,
	scene: PerfScene,
	selfTest: boolean,
): Promise<SceneOutcome> {
	const budget = resolveBudget(scene.budget);
	const runs: FrameMetrics[] = [];
	for (let index = 0; index < RUNS_PER_SCENE; index += 1) {
		process.stdout.write(
			`[perf] ${scene.name} run ${index + 1}/${RUNS_PER_SCENE}... `,
		);
		const metrics = await measureRun(browser, baseUrl, scene, null);
		runs.push(metrics);
		process.stdout.write(
			`${metrics.averageFps.toFixed(1)} fps, p95 ${metrics.p95IntervalMs.toFixed(1)} ms\n`,
		);
	}
	const median = medianByP95(runs);
	const violations = checkBudget(median, budget);

	let throttled: FrameMetrics | null = null;
	let throttledViolations: BudgetViolation[] = [];
	if (!selfTest) {
		process.stdout.write(`[perf] ${scene.name} throttled ${CPU_THROTTLE_RATE}x... `);
		throttled = await measureRun(browser, baseUrl, scene, CPU_THROTTLE_RATE);
		throttledViolations = checkBudget(throttled, budget);
		process.stdout.write(
			`${throttled.averageFps.toFixed(1)} fps, p95 ${throttled.p95IntervalMs.toFixed(1)} ms\n`,
		);
	}

	return {
		name: scene.name,
		budget,
		runs,
		median,
		violations,
		passed: violations.length === 0,
		throttled,
		throttledViolations,
	};
}

function tableRow(
	name: string,
	metrics: FrameMetrics,
	verdict: string,
): string {
	return `| ${name} | ${metrics.averageFps.toFixed(1)} | ${metrics.p95IntervalMs.toFixed(1)} | ${metrics.droppedFramePercent.toFixed(1)} | ${metrics.longestIntervalMs.toFixed(1)} | ${metrics.longFrameBlockingMs.toFixed(1)} | ${verdict} |`;
}

function buildSummary(outcomes: SceneOutcome[], mode: string): string {
	const header = [
		"| Scene | FPS | p95 (ms) | Dropped (%) | Longest (ms) | Blocking (ms) | Verdict |",
		"| --- | --- | --- | --- | --- | --- | --- |",
	];
	const rows = outcomes.map((outcome) =>
		tableRow(
			outcome.name,
			outcome.median,
			outcome.passed
				? "PASS"
				: `FAIL: ${describeViolations(outcome.violations)}`,
		),
	);
	const throttledRows = outcomes
		.filter(
			(outcome): outcome is SceneOutcome & { throttled: FrameMetrics } =>
				outcome.throttled !== null,
		)
		.map((outcome) =>
			tableRow(
				outcome.name,
				outcome.throttled,
				outcome.throttledViolations.length === 0
					? "report only, within budget"
					: `report only, over budget: ${describeViolations(outcome.throttledViolations)}`,
			),
		);
	const budgetLines = [
		`- p95 frame interval at most ${DEFAULT_BUDGET.p95IntervalMs} ms`,
		`- dropped frames at most ${DEFAULT_BUDGET.droppedFramePercent} %`,
		`- longest frame interval at most ${DEFAULT_BUDGET.longestIntervalMs} ms`,
		`- long frame blocking at most ${DEFAULT_BUDGET.longFrameBlockingMs} ms`,
	];

	const sections = [
		`# Animation performance (${mode})`,
		"",
		`Viewport ${VIEWPORT.width}x${VIEWPORT.height}. Median of ${RUNS_PER_SCENE} runs per scene, selected by p95 interval.`,
		"",
		"## Default budget",
		"",
		...budgetLines,
		"",
		"## Normal pass",
		"",
		...header,
		...rows,
	];

	if (throttledRows.length > 0) {
		sections.push(
			"",
			`## CPU throttled ${CPU_THROTTLE_RATE}x (report only)`,
			"",
			...header,
			...throttledRows,
		);
	}

	return `${sections.join("\n")}\n`;
}

function parseArguments(argv: string[]): { selfTest: boolean; trace: boolean; scenes: string[] } {
	let selfTest = false;
	let trace = false;
	const scenes: string[] = [];
	for (let index = 0; index < argv.length; index += 1) {
		const argument = argv[index];
		if (argument === "--self-test") {
			selfTest = true;
		} else if (argument === "--trace") {
			trace = true;
		} else if (argument === "--scene") {
			const names = argv[index + 1];
			if (!names) throw new Error("--scene needs a scene name");
			scenes.push(...names.split(",").filter(Boolean));
			index += 1;
		} else {
			throw new Error(`unknown argument: ${argument}`);
		}
	}
	return { selfTest, trace, scenes };
}

async function main(): Promise<number> {
	const { selfTest, trace, scenes: sceneNames } = parseArguments(
		process.argv.slice(2),
	);

	const scenes = selfTest
		? CONTROL_SCENES
		: sceneNames.length > 0
			? sceneNames.map(findScene)
			: DEFAULT_SCENES;

	process.stdout.write("[perf] building harness...\n");
	const buildStarted = Date.now();
	await build({
		configFile: join(perfDirectory, "vite.config.ts"),
		mode: "production",
		logLevel: "warn",
	});
	process.stdout.write(
		`[perf] harness built in ${((Date.now() - buildStarted) / 1000).toFixed(1)}s\n`,
	);

	const server = await startStaticServer();
	const browser = await chromium.launch({
		executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome",
		headless: true,
		args: [
			"--no-sandbox",
			"--disable-dev-shm-usage",
			"--hide-scrollbars",
			"--force-device-scale-factor=1",
			"--disable-background-timer-throttling",
			"--disable-backgrounding-occluded-windows",
			"--disable-renderer-backgrounding",
			"--disable-ipc-flooding-protection",
		],
	});

	await mkdir(resultsDirectory, { recursive: true });
	const measurementStarted = Date.now();
	const outcomes: SceneOutcome[] = [];
	const traces: string[] = [];
	try {
		for (const scene of scenes) {
			outcomes.push(await measureScene(browser, server.url, scene, selfTest));
			if (trace) traces.push(await traceScene(browser, server.url, scene));
		}
	} finally {
		await browser.close();
		await server.close();
	}
	const measurementSeconds = (Date.now() - measurementStarted) / 1000;
	const resultFile: ResultFile = {
		generatedAt: new Date().toISOString(),
		mode: selfTest ? "self-test" : "normal",
		viewport: `${VIEWPORT.width}x${VIEWPORT.height}`,
		runsPerScene: RUNS_PER_SCENE,
		defaultBudget: DEFAULT_BUDGET,
		scenes: outcomes,
	};
	await writeFile(
		join(resultsDirectory, "results.json"),
		`${JSON.stringify(resultFile, null, 2)}\n`,
	);
	await writeFile(
		join(resultsDirectory, "summary.md"),
		buildSummary(outcomes, selfTest ? "self-test" : "normal"),
	);

	process.stdout.write(`\n${buildSummary(outcomes, selfTest ? "self-test" : "normal")}`);
	for (const table of traces) process.stdout.write(`\n${table}`);
	process.stdout.write(
		`\n[perf] measurement took ${measurementSeconds.toFixed(1)}s\n`,
	);

	if (selfTest) {
		const smooth = outcomes.find((outcome) => outcome.name === "control-smooth");
		const jank = outcomes.find((outcome) => outcome.name === "control-jank");
		const detectorWorks = smooth?.passed === true && jank?.passed === false;
		process.stdout.write(
			detectorWorks
				? "[perf] self-test passed: smooth control passed and jank control failed\n"
				: "[perf] self-test FAILED: the detector did not separate smooth from jank\n",
		);
		return detectorWorks ? 0 : 1;
	}

	const failures = outcomes.filter((outcome) => !outcome.passed);
	if (failures.length > 0) {
		process.stdout.write(
			`[perf] ${failures.length} scene(s) over budget: ${failures.map((outcome) => outcome.name).join(", ")}\n`,
		);
		return 1;
	}
	process.stdout.write("[perf] every scene is within budget\n");
	return 0;
}

main().then(
	(code) => {
		process.exitCode = code;
	},
	(error: unknown) => {
		process.stderr.write(
			`[perf] ${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`,
		);
		process.exitCode = 1;
	},
);
