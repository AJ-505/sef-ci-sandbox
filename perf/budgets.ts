import type { FrameMetrics } from "./metrics.ts";

export interface PerformanceBudget {
	p95IntervalMs: number;
	droppedFramePercent: number;
	longestIntervalMs: number;
	longFrameBlockingMs: number;
}

export const DEFAULT_BUDGET: PerformanceBudget = {
	p95IntervalMs: 20,
	droppedFramePercent: 5,
	longestIntervalMs: 50,
	longFrameBlockingMs: 100,
};

export interface BudgetViolation {
	metric: keyof PerformanceBudget;
	limit: number;
	actual: number;
}

export function resolveBudget(
	override: Partial<PerformanceBudget> = {},
): PerformanceBudget {
	return { ...DEFAULT_BUDGET, ...override };
}

export function checkBudget(
	metrics: FrameMetrics,
	budget: PerformanceBudget,
): BudgetViolation[] {
	const violations: BudgetViolation[] = [];
	const compare = (
		metric: keyof PerformanceBudget,
		actual: number,
		limit: number,
	) => {
		if (actual > limit) violations.push({ metric, limit, actual });
	};

	compare("p95IntervalMs", metrics.p95IntervalMs, budget.p95IntervalMs);
	compare(
		"droppedFramePercent",
		metrics.droppedFramePercent,
		budget.droppedFramePercent,
	);
	compare(
		"longestIntervalMs",
		metrics.longestIntervalMs,
		budget.longestIntervalMs,
	);
	compare(
		"longFrameBlockingMs",
		metrics.longFrameBlockingMs,
		budget.longFrameBlockingMs,
	);

	return violations;
}

export function describeViolations(violations: BudgetViolation[]): string {
	return violations
		.map(
			(violation) =>
				`${violation.metric}=${violation.actual.toFixed(1)}>${violation.limit}`,
		)
		.join(", ");
}
