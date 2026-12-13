import type { Page } from "playwright-core";
import type { PerformanceBudget } from "./budgets.ts";

export interface PerfScene {
	name: string;
	budget?: Partial<PerformanceBudget>;
	control?: boolean;
	play: (page: Page) => Promise<void>;
}

interface Area {
	x: number;
	y: number;
	width: number;
	height: number;
}

const VIEWPORT_FALLBACK: Area = { x: 0, y: 0, width: 1440, height: 900 };

async function areaFor(page: Page, selector: string): Promise<Area> {
	const target = page.locator(selector).first();
	await target.waitFor({ state: "visible" });
	const box = await target.boundingBox();
	return box ?? VIEWPORT_FALLBACK;
}

async function sweepMouse(
	page: Page,
	area: Area,
	durationMs: number,
): Promise<void> {
	const deadline = Date.now() + durationMs;
	let step = 0;
	while (Date.now() < deadline) {
		const phase = step / 32;
		const x = area.x + area.width * (0.5 + 0.46 * Math.sin(phase));
		const y = area.y + area.height * (0.5 + 0.4 * Math.cos(phase * 0.72));
		await page.mouse.move(x, y);
		await page.waitForTimeout(16);
		step += 1;
	}
}

async function assertTransformChanges(
	page: Page,
	selector: string,
): Promise<void> {
	const readTransform = () =>
		page.evaluate(
			(target: string) => {
				const element = document.querySelector(target);
				return element ? getComputedStyle(element).transform : "missing";
			},
			selector,
		);
	const before = await readTransform();
	await page.waitForTimeout(120);
	const after = await readTransform();
	if (before === "missing" || before === after) {
		throw new Error(
			`${selector} did not animate (transform stayed ${before})`,
		);
	}
}

async function expectAttribute(
	page: Page,
	selector: string,
	attribute: string,
	present = true,
	value?: string,
): Promise<void> {
	await page.waitForFunction(
		([target, name, wanted, expected]) => {
			const actual = document.querySelector(target)?.getAttribute(name) ?? null;
			if (!wanted) return actual === null;
			return actual !== null && (expected === null || actual === expected);
		},
		[selector, attribute, present, value ?? null] as const,
		{ timeout: 3000 },
	);
}

export const PERF_SCENES: PerfScene[] = [
	{
		name: "control-smooth",
		control: true,
		play: async (page) => {
			const area = await areaFor(page, "[data-smooth-scene]");
			await assertTransformChanges(page, "[data-smooth-box]");
			await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2);
			await sweepMouse(page, area, 1600);
			await page.mouse.click(area.x + area.width / 2, area.y + area.height / 2);
			await page.mouse.wheel(0, 240);
			await sweepMouse(page, area, 1200);
		},
	},
	{
		name: "control-jank",
		control: true,
		play: async (page) => {
			const area = await areaFor(page, "[data-jank-scene]");
			await assertTransformChanges(page, "[data-jank-box]");
			await sweepMouse(page, area, 2600);
		},
	},
	{
		name: "signal-trend-chart",
		play: async (page) => {
			await page.locator("[data-perf-chart] svg").first().waitFor({
				state: "visible",
			});
			const area = await areaFor(page, "[data-perf-chart]");
			await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2);
			await page.waitForTimeout(200);
			await sweepMouse(page, area, 2600);
			const tooltip = page.locator(".recharts-tooltip-wrapper").first();
			await tooltip.waitFor({ state: "visible", timeout: 5000 });
		},
	},
	{
		name: "orbit-hover",
		play: async (page) => {
			const area = await areaFor(page, "[data-perf-orbit] .orbit");
			await sweepMouse(page, area, 3200);
			await page.locator(".orbit-pill").nth(3).hover();
			await expectAttribute(page, ".orbit-ring", "data-lit");
		},
	},
	{
		name: "orbit-zoom",
		play: async (page) => {
			const area = await areaFor(page, "[data-perf-orbit] .orbit");
			for (const index of [0, 5, 11]) {
				await page.locator(".orbit-pill").nth(index).click();
				await expectAttribute(page, ".orbit", "data-zoomed");
				await page.waitForTimeout(800);
				await sweepMouse(page, area, 500);
				await page.keyboard.press("Escape");
				await expectAttribute(page, ".orbit", "data-zoomed", false);
				await page.waitForTimeout(800);
			}
			await page.locator(".rank-row").nth(2).click();
			await expectAttribute(page, ".orbit", "data-zoomed");
			await page.keyboard.press("ArrowRight");
			await page.waitForTimeout(800);
			await page.keyboard.press("ArrowRight");
			await page.waitForTimeout(800);
		},
	},
	{
		name: "theme-reveal",
		play: async (page) => {
			await areaFor(page, "[data-perf-deck] .orbit");
			for (const theme of ["dark", "light", "dark"]) {
				await page.locator(".theme-switch").click();
				await page.locator(".theme-ink").waitFor({ state: "attached" });
				await expectAttribute(page, "html", "data-theme", true, theme);
				await page.locator(".theme-ink").waitFor({ state: "detached" });
				await page.waitForTimeout(300);
			}
		},
	},
	{
		name: "journey-hover",
		play: async (page) => {
			const stage = await areaFor(page, "[data-perf-journey] .constellation");
			await sweepMouse(page, stage, 3200);
			await page.locator('[data-planet="careers"]').hover();
			await expectAttribute(page, ".constellation", "data-lit");
		},
	},
	{
		name: "journey-open",
		play: async (page) => {
			await areaFor(page, "[data-perf-journey] .constellation");
			for (const key of ["sis", "guidance_counselling", "careers"]) {
				await page.locator(`[data-planet="${key}"]`).click();
				await page.locator(".journey-card").waitFor({ state: "visible" });
				await expectAttribute(page, `[data-planet="${key}"]`, "data-open");
				await page.waitForTimeout(700);
				await page.keyboard.press("ArrowRight");
				await page.waitForTimeout(500);
				await page.keyboard.press("Escape");
				await page.locator(".journey-card").waitFor({ state: "detached" });
				await page.waitForTimeout(400);
			}
		},
	},
	{
		name: "careers-board",
		play: async (page) => {
			await areaFor(page, "[data-perf-careers] .careers-hero");
			for (let round = 0; round < 2; round++) {
				await page.locator("[data-perf-remount]").click();
				await page.locator(".careers-average").waitFor({ state: "visible" });
				await page.waitForTimeout(1400);
			}
			const board = await areaFor(page, "#board");
			await page.mouse.move(board.x + board.width * 0.5, board.y + board.height / 2);
			for (let step = 0; step < 40; step++) {
				await page.mouse.wheel(0, 90);
				await page.waitForTimeout(32);
			}
			await page.waitForTimeout(400);
			const scrolled = await page.evaluate(() => document.getElementById("board")?.scrollTop ?? 0);
			if (scrolled < 1200) throw new Error(`careers-board: the board scrolled ${scrolled}px, expected at least 1200px`);
		},
	},
	{
		name: "dock-peek",
		play: async (page) => {
			const board = await areaFor(page, "#board");
			const bottom = board.y + board.height - 14;
			await page.mouse.click(board.x + board.width * 0.2, board.y + 120);
			await expectAttribute(page, ".dock", "data-mode", true, "hidden");
			for (let round = 0; round < 3; round++) {
				await page.mouse.move(board.x + board.width * 0.3, bottom, { steps: 12 });
				await expectAttribute(page, ".dock", "data-mode", true, "peek");
				for (let step = 0; step <= 24; step++) {
					await page.mouse.move(board.x + board.width * (0.3 + step / 60), bottom);
					await page.waitForTimeout(16);
				}
				await page.mouse.move(board.x + board.width * 0.5, board.y + 160, { steps: 12 });
				await expectAttribute(page, ".dock", "data-mode", true, "hidden");
			}
		},
	},
	{
		name: "board-scroll",
		play: async (page) => {
			const board = await areaFor(page, "#board");
			await page.mouse.move(board.x + board.width * 0.15, board.y + board.height / 2);
			for (let step = 0; step < 30; step++) {
				await page.mouse.wheel(0, 90);
				await page.waitForTimeout(32);
			}
			await page.keyboard.press("ArrowUp");
			await page.waitForTimeout(700);
			await page.keyboard.press("ArrowUp");
			await page.waitForTimeout(700);
			await page.keyboard.press("ArrowDown");
			await page.waitForTimeout(700);
		},
	},
	{
		name: "palette-search",
		play: async (page) => {
			await areaFor(page, "[data-perf-deck] .orbit");
			for (const query of ["ada okafor", "malaria", "hall hope"]) {
				await page.keyboard.press("Control+k");
				await page.locator(".palette input").waitFor({ state: "visible" });
				await page.keyboard.type(query, { delay: 70 });
				for (let step = 0; step < 5; step++) {
					await page.keyboard.press("ArrowDown");
					await page.waitForTimeout(40);
				}
				await page.keyboard.press("Escape");
				await page.waitForTimeout(300);
			}
			await page.keyboard.type("chap", { delay: 70 });
			await page.locator(".palette [role=option]").first().waitFor({ state: "visible" });
			await page.keyboard.press("Escape");
		},
	},
];

export const DEFAULT_SCENES: PerfScene[] = PERF_SCENES.filter(
	(scene) => scene.control !== true,
);

export const CONTROL_SCENES: PerfScene[] = PERF_SCENES.filter(
	(scene) => scene.control === true,
);

export function findScene(name: string): PerfScene {
	const scene = PERF_SCENES.find((candidate) => candidate.name === name);
	if (!scene) {
		throw new Error(
			`unknown scene "${name}"; known scenes: ${PERF_SCENES.map((candidate) => candidate.name).join(", ")}`,
		);
	}
	return scene;
}
