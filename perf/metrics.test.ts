import { describe, expect, it } from "vitest";
import {
	FRAME_INTERVAL_BUDGET_MS,
	droppedFramesForInterval,
	intervalsFor,
	longFrameBlockingMs,
	percentile,
	summarize,
} from "./metrics.ts";

const STEADY_FRAME_MS = FRAME_INTERVAL_BUDGET_MS;

function steadyFrames(count: number): number[] {
	return Array.from({ length: count }, (_, index) => index * STEADY_FRAME_MS);
}

describe("summarize", () => {
	it("returns zeros for an empty recording", () => {
		const metrics = summarize([]);
		expect(metrics).toEqual({
			frameCount: 0,
			durationMs: 0,
			averageFps: 0,
			p50IntervalMs: 0,
			p95IntervalMs: 0,
			p99IntervalMs: 0,
			longestIntervalMs: 0,
			droppedFrames: 0,
			droppedFramePercent: 0,
			longFrameBlockingMs: 0,
		});
	});

	it("handles a single frame without inventing intervals", () => {
		const metrics = summarize([12.5]);
		expect(metrics.frameCount).toBe(1);
		expect(metrics.durationMs).toBe(0);
		expect(metrics.averageFps).toBe(0);
		expect(metrics.p95IntervalMs).toBe(0);
		expect(metrics.longestIntervalMs).toBe(0);
		expect(metrics.droppedFrames).toBe(0);
	});

	it("counts a single 100 ms stall as five dropped frames", () => {
		const metrics = summarize([0, 100, 116.67]);
		expect(metrics.frameCount).toBe(3);
		expect(metrics.longestIntervalMs).toBe(100);
		expect(metrics.p95IntervalMs).toBe(100);
		expect(metrics.droppedFrames).toBe(5);
		expect(metrics.droppedFramePercent).toBeCloseTo((5 / 7) * 100, 5);
	});

	it("reads a steady 60 fps stream as zero drops at 60 fps", () => {
		const metrics = summarize(steadyFrames(61));
		expect(metrics.frameCount).toBe(61);
		expect(metrics.averageFps).toBeCloseTo(60, 5);
		expect(metrics.durationMs).toBeCloseTo(1000, 5);
		expect(metrics.p95IntervalMs).toBeCloseTo(STEADY_FRAME_MS, 5);
		expect(metrics.droppedFrames).toBe(0);
		expect(metrics.droppedFramePercent).toBe(0);
	});

	it("uses nearest rank percentiles", () => {
		const intervals = [10, 20, 30, 40];
		expect(percentile(intervals, 50)).toBe(20);
		expect(percentile(intervals, 95)).toBe(40);
		expect(percentile(intervals, 99)).toBe(40);
		expect(percentile([], 95)).toBe(0);
		expect(percentile([7], 95)).toBe(7);
	});

	it("derives intervals from consecutive frames only", () => {
		expect(intervalsFor([0, 16, 40, 41])).toEqual([16, 24, 1]);
		expect(intervalsFor([])).toEqual([]);
		expect(intervalsFor([5])).toEqual([]);
	});
});

describe("droppedFramesForInterval", () => {
	it("counts N minus one misses for an N frame interval", () => {
		expect(droppedFramesForInterval(STEADY_FRAME_MS)).toBe(0);
		expect(droppedFramesForInterval(STEADY_FRAME_MS * 2)).toBe(1);
		expect(droppedFramesForInterval(STEADY_FRAME_MS * 3)).toBe(2);
		expect(droppedFramesForInterval(100)).toBe(5);
	});

	it("never reports negative drops for short intervals", () => {
		expect(droppedFramesForInterval(0)).toBe(0);
		expect(droppedFramesForInterval(4)).toBe(0);
	});
});

describe("longFrameBlockingMs", () => {
	it("prefers blockingDuration and falls back to duration", () => {
		expect(
			longFrameBlockingMs([
				{ duration: 60, blockingDuration: 45, startTime: 0 },
				{ duration: 55, startTime: 100 },
			]),
		).toBe(100);
	});

	it("is zero without long frames", () => {
		expect(longFrameBlockingMs([])).toBe(0);
	});
});
