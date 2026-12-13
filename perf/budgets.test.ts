import { describe, expect, it } from "vitest";
import { DEFAULT_BUDGET, checkBudget, resolveBudget } from "./budgets.ts";
import type { FrameMetrics } from "./metrics.ts";

function metricsWith(override: Partial<FrameMetrics>): FrameMetrics {
	return {
		frameCount: 120,
		durationMs: 2000,
		averageFps: 60,
		p50IntervalMs: 16.7,
		p95IntervalMs: 17,
		p99IntervalMs: 18,
		longestIntervalMs: 20,
		droppedFrames: 0,
		droppedFramePercent: 0,
		longFrameBlockingMs: 0,
		...override,
	};
}

describe("checkBudget", () => {
	it("passes a healthy run against the default budget", () => {
		expect(checkBudget(metricsWith({}), DEFAULT_BUDGET)).toEqual([]);
	});

	it("reports every metric that breaks its limit", () => {
		const violations = checkBudget(
			metricsWith({
				p95IntervalMs: 24,
				droppedFramePercent: 9,
				longestIntervalMs: 70,
				longFrameBlockingMs: 140,
			}),
			DEFAULT_BUDGET,
		);
		expect(violations.map((violation) => violation.metric)).toEqual([
			"p95IntervalMs",
			"droppedFramePercent",
			"longestIntervalMs",
			"longFrameBlockingMs",
		]);
	});

	it("treats a value exactly at the limit as passing", () => {
		const violations = checkBudget(
			metricsWith({
				p95IntervalMs: 20,
				droppedFramePercent: 5,
				longestIntervalMs: 50,
				longFrameBlockingMs: 100,
			}),
			DEFAULT_BUDGET,
		);
		expect(violations).toEqual([]);
	});
});

describe("resolveBudget", () => {
	it("merges a scene override over the defaults", () => {
		const budget = resolveBudget({ p95IntervalMs: 24 });
		expect(budget).toEqual({ ...DEFAULT_BUDGET, p95IntervalMs: 24 });
	});

	it("returns the defaults without an override", () => {
		expect(resolveBudget()).toEqual(DEFAULT_BUDGET);
	});
});
