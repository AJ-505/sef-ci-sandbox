import { describe, expect, it } from "vitest";
import {
	bars,
	blend,
	folded,
	GALAXY,
	HOLE,
	seeds,
	sector,
	separate,
	spread,
	VIEW,
	weekAt,
	zoom,
} from "./geometry";

const weekly = [
	[10, 20, 30],
	[5, 5, 5],
	[0, 0, 0],
];

describe("spread", () => {
	const arcs = spread([400, 100, 0], weekly);

	it("gives busier touchpoints wider wedges, by square root", () => {
		const spans = arcs.map((arc) => arc.end - arc.start);
		expect(spans[0] / spans[1]).toBeCloseTo(2, 1);
		expect(spans[2]).toBeGreaterThan(0);
	});

	it("never lets wedges overlap and fits one turn", () => {
		for (let index = 1; index < arcs.length; index++) {
			expect(arcs[index].start).toBeGreaterThanOrEqual(arcs[index - 1].end);
		}
		expect(arcs[arcs.length - 1].end - arcs[0].start).toBeLessThan(Math.PI * 2);
	});

	it("gives the busiest touchpoint the full bar length", () => {
		expect(arcs[0].reach * 30).toBeCloseTo(1);
	});

	it("keeps a quiet touchpoint's weekly shape readable", () => {
		const tallest = arcs[1].reach * 5;
		expect(tallest).toBeGreaterThanOrEqual(0.42);
		expect(tallest).toBeLessThan(1);
	});
});

describe("zoom", () => {
	const base = spread([400, 100, 50], weekly);
	const zoomed = zoom(base, 1, weekly[1]);

	it("opens the chosen wedge to almost a full turn", () => {
		expect(zoomed[1].end - zoomed[1].start).toBeGreaterThan(Math.PI * 1.95);
	});

	it("closes every other wedge", () => {
		expect(zoomed[0].end - zoomed[0].start).toBe(0);
		expect(zoomed[2].end - zoomed[2].start).toBe(0);
	});

	it("scales bars against the chosen touchpoint alone", () => {
		expect(zoomed[1].reach).toBeCloseTo(1 / 5);
	});

	it("blends smoothly between the two layouts", () => {
		const half = blend(base, zoomed, 0.5);
		expect(half[1].start).toBeCloseTo((base[1].start + zoomed[1].start) / 2);
		expect(blend(base, zoomed, 1)).toEqual(zoomed);
		expect(blend(folded(base), base, 0)[0].end).toBe(base[0].start);
	});
});

describe("paths", () => {
	it("draws nothing for an empty wedge", () => {
		expect(sector(10, 20, 1, 1)).toBe("");
		expect(bars({ start: 1, end: 1, reach: 1 }, [1, 2])).toBe("");
	});

	it("draws one closed shape per week", () => {
		const path = bars({ start: 0, end: 1, reach: 0.1 }, [1, 2, 3]);
		expect(path.match(/Z/g)).toHaveLength(3);
	});
});

describe("seeds", () => {
	it("keeps every student inside the ring and out of the centre", () => {
		for (const [x, y] of seeds(300)) {
			const radius = Math.hypot(x - VIEW / 2, y - VIEW / 2);
			expect(radius).toBeGreaterThanOrEqual(HOLE - 0.01);
			expect(radius).toBeLessThanOrEqual(GALAXY + 0.01);
		}
	});
});

describe("weekAt", () => {
	it("reads the week under an angle in the zoomed view", () => {
		expect(weekAt(-Math.PI / 2 + 0.01, 12)).toBe(0);
		expect(weekAt(Math.PI / 2 - 0.01, 12)).toBe(5);
		expect(weekAt(-Math.PI / 2 - 0.01, 12)).toBe(11);
	});
});

describe("separate", () => {
	it("leaves labels alone when they already have room", () => {
		expect(separate([0, 1, 2, 3], 0.5)).toEqual([0, 1, 2, 3]);
	});

	it("pushes crowded labels apart and keeps their order", () => {
		const placed = separate([0, 0.05, 0.1, 3], 0.3);
		for (let index = 1; index < placed.length; index++) {
			expect(placed[index] - placed[index - 1]).toBeGreaterThanOrEqual(0.3 - 1e-3);
		}
		expect(placed[1]).toBeCloseTo(0.05, 1);
	});

	it("respects the gap across the top of the circle", () => {
		const placed = separate([0.02, 2, Math.PI * 2 - 0.02], 0.4);
		expect(placed[0] + Math.PI * 2 - placed[2]).toBeGreaterThanOrEqual(0.4 - 1e-3);
	});
});
