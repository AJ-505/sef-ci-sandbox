import { describe, expect, it } from "vitest";
import { arcs, domain, PLOT, trajectory } from "./charts";

describe("domain", () => {
	it("frames the values with room on both sides, in steps of ten", () => {
		expect(domain([40, 44, 53, 60, 66])).toEqual([30, 80]);
		expect(domain([2, 98])).toEqual([0, 100]);
	});

	it("never collapses to a sliver", () => {
		const [low, high] = domain([50, 51]);
		expect(high - low).toBeGreaterThanOrEqual(20);
	});
});

describe("trajectory", () => {
	const points = [
		{ year: 2, average: 44, expected: 40 },
		{ year: 3, average: 53, expected: 52 },
		{ year: 4, average: 60, expected: 62 },
	];
	const chart = trajectory(points);

	const start = PLOT.left + PLOT.inset;
	const end = PLOT.width - PLOT.right - PLOT.inset;

	it("spreads the years across the plot, clear of the axis", () => {
		expect(chart.years.map((year) => year.x)).toEqual([start, (start + end) / 2, end]);
	});

	it("closes the area under the average along the floor of the plot", () => {
		const floor = PLOT.height - PLOT.bottom;
		expect(chart.area.startsWith(chart.actual)).toBe(true);
		expect(chart.area.endsWith(`L${end.toFixed(1)} ${floor}L${start.toFixed(1)} ${floor}Z`)).toBe(true);
		expect(trajectory([]).area).toBe("");
	});

	it("draws higher scores nearer the top and marks who is behind", () => {
		const [two, , four] = chart.years;
		expect(two.actual).toBeLessThan(two.expected);
		expect(four.actual).toBeGreaterThan(four.expected);
		expect(chart.years.map((year) => year.ahead)).toEqual([true, true, false]);
	});

	it("keeps every line inside the plot", () => {
		for (const year of chart.years) {
			for (const y of [year.actual, year.expected]) {
				expect(y).toBeGreaterThanOrEqual(PLOT.top);
				expect(y).toBeLessThanOrEqual(PLOT.height - PLOT.bottom);
			}
		}
		expect(chart.actual.startsWith("M")).toBe(true);
		expect(chart.actual.split("L")).toHaveLength(3);
	});

	it("centres a single year", () => {
		const [only] = trajectory([{ year: 5, average: 70, expected: 66 }]).years;
		expect(only.x).toBe((start + end) / 2);
	});
});

describe("arcs", () => {
	it("shares the ring by value and leaves gaps between parts", () => {
		const parts = arcs(
			[
				{ key: "a", value: 1 },
				{ key: "b", value: 0 },
				{ key: "c", value: 3 },
			],
			104,
			2,
		);
		expect(parts.map((part) => part.key)).toEqual(["a", "c"]);
		expect(parts[0]).toEqual({ key: "a", length: 25, start: 0 });
		expect(parts[1]).toEqual({ key: "c", length: 75, start: 27 });
	});

	it("draws nothing when there is nothing to share", () => {
		expect(arcs([{ key: "a", value: 0 }], 100)).toEqual([]);
	});
});
