import { describe, expect, it } from "vitest";
import {
	ALERT_STATUSES,
	ELECTION_STATUSES,
	HOUSING_ISSUE_STATUSES,
	INGESTION_RUN_STATUSES,
	mentorStatus,
	RESPONSE_STATUSES,
	SOURCE_STATUSES,
	STAFF_LAYERS,
	STUDENT_STATUSES,
} from "../convex/constants";
import {
	HOUSING_ISSUE_TRANSITIONS,
	ISSUE_STEP_ORDER,
	MENTOR_ASSIGNMENT_TRANSITIONS,
	MENTOR_REQUEST_TRANSITIONS,
	RESPONSE_TRANSITIONS,
	SOURCE_EVENTS,
} from "../convex/states";
import page from "./statechart.html?raw";

const files = import.meta.glob(["../convex/*.ts", "../src/**/*.{ts,tsx}"], {
	eager: true,
	query: "?raw",
	import: "default",
}) as Record<string, string>;

type ChartNode = { id: string; value?: string; layer?: string; at: number[] };
type ChartGroup = { id: string; members: string[] };
type ChartEdge = {
	from: string;
	to: string;
	rule?: boolean;
	event?: string | string[];
	step?: string | string[];
};
type ChartRegion = {
	id: string;
	code?: string;
	lane: string;
	machine?: string;
	nodes: ChartNode[];
	groups?: ChartGroup[];
	edges?: ChartEdge[];
};
type Chart = {
	lanes: Array<{ id: string }>;
	regions: ChartRegion[];
	links: Array<{ from: string; to: string }>;
};

const source = page.match(
	/<script type="application\/json" id="model">([\s\S]*?)<\/script>/,
);
if (!source) throw new Error("docs/statechart.html has no model block");
const chart = JSON.parse(source[1]) as Chart;

const sorted = (values: Iterable<string>) => [...new Set(values)].sort();
const list = (value: string | string[] | undefined) =>
	value === undefined ? [] : Array.isArray(value) ? value : [value];

function machine(name: string) {
	const region = chart.regions.find((r) => r.machine === name);
	if (!region) throw new Error(`The chart has no "${name}" machine`);
	return region;
}

function leaves(region: ChartRegion, id: string): ChartNode[] {
	const group = region.groups?.find((g) => g.id === id);
	if (!group) return region.nodes.filter((n) => n.id === id);
	return group.members.flatMap((member) => leaves(region, member));
}

function values(region: ChartRegion, key: "value" | "layer" = "value") {
	return sorted(region.nodes.flatMap((n) => (n[key] ? [n[key]] : [])));
}

function rulePairs(region: ChartRegion, withEvents = false) {
	const pairs: string[] = [];
	for (const edge of region.edges ?? []) {
		if (!edge.rule) continue;
		for (const from of leaves(region, edge.from)) {
			for (const to of leaves(region, edge.to)) {
				const move = `${from.value}>${to.value}`;
				if (!withEvents) pairs.push(move);
				for (const event of withEvents ? list(edge.event) : []) {
					pairs.push(`${event}:${move}`);
				}
			}
		}
	}
	return sorted(pairs);
}

function tablePairs(table: Record<string, string[]>) {
	return sorted(
		Object.entries(table).flatMap(([from, targets]) =>
			targets.map((to) => `${from}>${to}`),
		),
	);
}

function statesIn(table: Record<string, string[]>) {
	return sorted(
		Object.entries(table).flatMap(([from, targets]) =>
			targets.length ? [from, ...targets] : [],
		),
	);
}

describe("the state chart", () => {
	it("points only at things that exist", () => {
		const lanes = new Set(chart.lanes.map((lane) => lane.id));
		const ids = new Set<string>();
		for (const region of chart.regions) {
			expect(lanes.has(region.lane), region.id).toBe(true);
			const local = new Set([
				...region.nodes.map((n) => n.id),
				...(region.groups ?? []).map((g) => g.id),
			]);
			for (const id of local) ids.add(`${region.id}.${id}`);
			for (const group of region.groups ?? []) {
				for (const member of group.members) {
					expect(local.has(member), `${region.id}.${member}`).toBe(true);
				}
			}
			for (const edge of region.edges ?? []) {
				expect(local.has(edge.from), `${region.id}.${edge.from}`).toBe(true);
				expect(local.has(edge.to), `${region.id}.${edge.to}`).toBe(true);
			}
		}
		for (const link of chart.links) {
			expect(ids.has(link.from), link.from).toBe(true);
			expect(ids.has(link.to), link.to).toBe(true);
		}
	});

	it("draws the data source as SOURCE_EVENTS says", () => {
		const region = machine("source");
		expect(values(region)).toEqual(sorted(SOURCE_STATUSES));
		const table = Object.entries(SOURCE_EVENTS).flatMap(([event, rule]) =>
			rule.from.map((from) => `${event}:${from}>${rule.to}`),
		);
		expect(rulePairs(region, true)).toEqual(sorted(table));
	});

	it("draws the form answer as RESPONSE_TRANSITIONS says", () => {
		const region = machine("response");
		expect(values(region)).toEqual(sorted(RESPONSE_STATUSES));
		expect(rulePairs(region)).toEqual(tablePairs(RESPONSE_TRANSITIONS));
	});

	it("draws the mentor request and the pairing as their tables say", () => {
		const request = machine("mentorRequest");
		expect(values(request)).toEqual(statesIn(MENTOR_REQUEST_TRANSITIONS));
		expect(rulePairs(request)).toEqual(tablePairs(MENTOR_REQUEST_TRANSITIONS));
		const pairing = machine("pairing");
		expect(values(pairing)).toEqual(statesIn(MENTOR_ASSIGNMENT_TRANSITIONS));
		expect(rulePairs(pairing)).toEqual(
			tablePairs(MENTOR_ASSIGNMENT_TRANSITIONS),
		);
	});

	it("draws the housing issue as HOUSING_ISSUE_TRANSITIONS says", () => {
		const region = machine("housing");
		expect(values(region)).toEqual(sorted(HOUSING_ISSUE_STATUSES));
		expect(rulePairs(region)).toEqual(tablePairs(HOUSING_ISSUE_TRANSITIONS));
	});

	it("draws every issue status, level and step", () => {
		const region = machine("issue");
		expect(values(region)).toEqual(sorted(ALERT_STATUSES));
		expect(values(region, "layer")).toEqual(sorted(STAFF_LAYERS));
		const steps = (region.edges ?? []).flatMap((edge) => list(edge.step));
		expect(sorted(steps)).toEqual(sorted(ISSUE_STEP_ORDER));
	});

	it("draws every status of the other machines", () => {
		expect(values(machine("run"))).toEqual(sorted(INGESTION_RUN_STATUSES));
		expect(values(machine("student"))).toEqual(sorted(STUDENT_STATUSES));
		expect(values(machine("mentor"))).toEqual(
			sorted(mentorStatus.members.map((member) => member.value)),
		);
		const election = machine("election")
			.nodes.filter((n) => n.value)
			.sort((a, b) => a.at[0] - b.at[0])
			.map((n) => n.value);
		expect(election).toEqual(ELECTION_STATUSES);
	});
});

describe("each part of the chart", () => {
	it("names code that still exists", () => {
		const missing: string[] = [];
		for (const region of chart.regions) {
			let file = "";
			for (const part of (region.code ?? "").split(" · ")) {
				const [first, ...symbols] = part.split(" ");
				if (/\.tsx?$/.test(first)) file = `../${first}`;
				else symbols.unshift(first);
				const text = files[file];
				if (text === undefined) missing.push(`${region.id}: ${file}`);
				for (const symbol of symbols) {
					if (!text?.includes(symbol)) missing.push(`${region.id}: ${symbol} in ${file}`);
				}
			}
		}
		expect(chart.regions.length).toBeGreaterThan(15);
		expect(missing).toEqual([]);
	});
});
