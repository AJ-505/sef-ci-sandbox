import { describe, expect, it } from "vitest";
import { follow, type Motion, nearestCenter, read } from "./pointer";

const board = { left: 0, right: 1200, top: 48, bottom: 800 };

function glide(from: [number, number], to: [number, number], steps = 6): Motion {
	let motion: Motion | null = null;
	for (let step = 0; step <= steps; step++) {
		const x = from[0] + ((to[0] - from[0]) * step) / steps;
		const y = from[1] + ((to[1] - from[1]) * step) / steps;
		motion = follow(motion, x, y, step * 16);
	}
	return motion as Motion;
}

describe("the dock reading", () => {
	it("opens when the pointer rests near the bottom edge", () => {
		expect(read(glide([600, 760], [600, 770]), board).nearBottom).toBe(true);
	});

	it("opens early when the pointer is heading fast for the bottom", () => {
		const reading = read(glide([600, 560], [600, 660]), board);
		expect(reading.nearBottom).toBe(true);
	});

	it("stays shut when the pointer drifts slowly in the middle", () => {
		expect(read(glide([600, 400], [610, 404]), board).nearBottom).toBe(false);
	});

	it("stays shut when the pointer moves up away from the bottom", () => {
		expect(read(glide([600, 700], [600, 620]), board).nearBottom).toBe(false);
	});

	it("aims at where the pointer will land", () => {
		const reading = read(glide([300, 600], [420, 700]), board);
		expect(reading.aimX).toBeGreaterThan(420);
	});
});

describe("the edge reading", () => {
	it("sees the left edge when close", () => {
		expect(read(glide([30, 400], [20, 400]), board).edge).toBe("left");
	});

	it("predicts the right edge from a fast sweep", () => {
		expect(read(glide([980, 420], [1100, 420]), board).edge).toBe("right");
	});

	it("ignores edges near the corners where the dock and bar live", () => {
		expect(read(glide([10, 790], [8, 792]), board).edge).toBeNull();
	});
});

describe("follow", () => {
	it("forgets speed after a long pause", () => {
		const first = follow(null, 0, 0, 0);
		const moving = follow(first, 50, 0, 10);
		const paused = follow(moving, 60, 0, 400);
		expect(paused.vx).toBe(0);
	});
});

describe("nearestCenter", () => {
	it("picks the closest tab", () => {
		expect(nearestCenter([100, 200, 300], 240)).toBe(1);
		expect(nearestCenter([], 240)).toBe(-1);
	});
});
