import { describe, expect, it } from "vitest";
import { hotspots, hotspotTable, type TraceEvent } from "./trace.ts";

const thread = (tid: number, name: string): TraceEvent => ({
	name: "thread_name",
	ph: "M",
	ts: 0,
	pid: 1,
	tid,
	args: { name },
});

const span = (tid: number, name: string, ts: number, dur: number): TraceEvent => ({ name, ph: "X", ts, dur, pid: 1, tid });

describe("hotspots", () => {
	it("charges each span only for the time its children do not cover", () => {
		const spots = hotspots([
			thread(1, "CrRendererMain"),
			span(1, "RunTask", 0, 10_000),
			span(1, "Paint", 1_000, 7_000),
			span(1, "UpdateLayoutTree", 1_500, 2_000),
		]);
		expect(spots).toEqual([
			{ thread: "CrRendererMain", name: "Paint", selfMs: 5, count: 1 },
			{ thread: "CrRendererMain", name: "RunTask", selfMs: 3, count: 1 },
			{ thread: "CrRendererMain", name: "UpdateLayoutTree", selfMs: 2, count: 1 },
		]);
	});

	it("adds up repeated events and folds numbered worker threads together", () => {
		const spots = hotspots([
			thread(2, "CompositorTileWorker1"),
			thread(3, "CompositorTileWorker2"),
			span(2, "RasterTask", 0, 3_000),
			span(3, "RasterTask", 0, 5_000),
			span(2, "RasterTask", 4_000, 1_000),
		]);
		expect(spots).toEqual([{ thread: "CompositorTileWorker", name: "RasterTask", selfMs: 9, count: 3 }]);
	});

	it("ignores instant events, metadata and spans without a duration", () => {
		const spots = hotspots([
			thread(1, "CrRendererMain"),
			{ name: "Mark", ph: "I", ts: 5, pid: 1, tid: 1 },
			span(1, "Empty", 0, 0),
			span(1, "Layout", 10, 2_000),
		]);
		expect(spots.map((spot) => spot.name)).toEqual(["Layout"]);
	});

	it("keeps only the most expensive entries", () => {
		const events = Array.from({ length: 20 }, (_, index) => span(1, `Task${index}`, index * 100_000, (index + 1) * 1_000));
		const spots = hotspots(events, 3);
		expect(spots.map((spot) => spot.name)).toEqual(["Task19", "Task18", "Task17"]);
	});
});

describe("hotspotTable", () => {
	it("renders a markdown table", () => {
		const table = hotspotTable("theme-reveal", [{ thread: "VizCompositorThread", name: "DrawFrame", selfMs: 12.34, count: 7 }]);
		expect(table).toContain("Where the time went in theme-reveal");
		expect(table).toContain("| VizCompositorThread | DrawFrame | 12.3 | 7 |");
	});
});
