import { FEED_TOUCHPOINTS } from "@convex/feeds";
import { describe, expect, it } from "vitest";
import { arrow, CORE, CX, CY, constellation, HEIGHT, ORDER, WIDTH } from "./constellation";

const LABEL = 34;

const points = FEED_TOUCHPOINTS.map((key, index) => ({ key, contacts: index % 4 === 0 ? 0 : index * 3 }));
const planets = constellation(points);

describe("constellation", () => {
	it("places every touchpoint once, in the grouped order", () => {
		expect(ORDER.flat().sort()).toEqual([...FEED_TOUCHPOINTS].sort());
		expect(planets.map((planet) => planet.key)).toEqual(ORDER.flat());
	});

	it("keeps every planet and its label inside the drawing", () => {
		for (const planet of planets) {
			expect(planet.x - planet.r).toBeGreaterThanOrEqual(0);
			expect(planet.x + planet.r).toBeLessThanOrEqual(WIDTH);
			expect(planet.y - planet.r - (planet.above ? LABEL : 0)).toBeGreaterThanOrEqual(0);
			expect(planet.y + planet.r + (planet.above ? 0 : LABEL)).toBeLessThanOrEqual(HEIGHT);
		}
	});

	it("never lets two planets touch", () => {
		for (const [index, planet] of planets.entries()) {
			for (const other of planets.slice(index + 1)) {
				const gap = Math.hypot(planet.x - other.x, planet.y - other.y) - planet.r - other.r;
				expect(gap).toBeGreaterThan(20);
			}
		}
	});

	it("sizes planets by the square root of contacts and marks quiet ones", () => {
		const quiet = planets.filter((planet) => planet.quiet);
		expect(quiet.map((planet) => planet.key).sort()).toEqual(
			points.filter((point) => point.contacts === 0).map((point) => point.key).sort(),
		);
		const busiest = planets.reduce((best, planet) => (planet.r > best.r ? planet : best));
		expect(busiest.key).toBe(points.reduce((best, point) => (point.contacts > best.contacts ? point : best)).key);
	});

	it("centres the first group across the top", () => {
		const top = planets.slice(0, ORDER[0].length);
		const middle = top.reduce((sum, planet) => sum + planet.x, 0) / top.length;
		expect(Math.abs(middle - CX)).toBeLessThan(60);
		for (const planet of top) expect(planet.y).toBeLessThan(CY);
	});

	it("puts labels above the planets whose arrows arrive from below", () => {
		expect(planets.slice(0, ORDER[0].length).every((planet) => planet.above)).toBe(true);
		for (const planet of planets) {
			if (planet.above) expect(planet.y).toBeLessThan(CY - 80);
			if (planet.y > CY) expect(planet.above).toBe(false);
		}
	});

	it("leaves out touchpoints that have no data", () => {
		expect(constellation(points.slice(0, 3)).map((planet) => planet.key).sort()).toEqual(
			points.slice(0, 3).map((point) => point.key).sort(),
		);
	});
});

describe("arrow", () => {
	it("leaves the student and stops short of the planet", () => {
		for (const planet of planets) {
			const shape = arrow(planet);
			const [, sx, sy] = shape.d.match(/^M([\d.-]+) ([\d.-]+)/)?.map(Number) ?? [];
			const [, tx, ty] = shape.head.match(/^M([\d.-]+) ([\d.-]+)/)?.map(Number) ?? [];
			expect(Math.hypot(sx - CX, sy - CY)).toBeGreaterThan(CORE);
			expect(Math.hypot(tx - planet.x, ty - planet.y)).toBeGreaterThan(planet.r);
			expect(shape.length).toBeGreaterThan(40);
			expect(shape.head.endsWith("Z")).toBe(true);
		}
	});
});
