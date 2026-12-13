export const FRAME_INTERVAL_BUDGET_MS = 1000 / 60;

export interface LongFrameEntry {
	duration: number;
	blockingDuration?: number;
	startTime?: number;
}

export interface FrameMetrics {
	frameCount: number;
	durationMs: number;
	averageFps: number;
	p50IntervalMs: number;
	p95IntervalMs: number;
	p99IntervalMs: number;
	longestIntervalMs: number;
	droppedFrames: number;
	droppedFramePercent: number;
	longFrameBlockingMs: number;
}

export function intervalsFor(frames: number[]): number[] {
	const intervals: number[] = [];
	for (let index = 1; index < frames.length; index += 1) {
		intervals.push(frames[index] - frames[index - 1]);
	}
	return intervals;
}

export function percentile(values: number[], rank: number): number {
	if (values.length === 0) return 0;
	const sorted = [...values].sort((left, right) => left - right);
	const position = Math.ceil((rank / 100) * sorted.length);
	const index = Math.min(sorted.length - 1, Math.max(0, position - 1));
	return sorted[index];
}

export function droppedFramesForInterval(intervalMs: number): number {
	return Math.max(0, Math.round(intervalMs / FRAME_INTERVAL_BUDGET_MS) - 1);
}

export function longFrameBlockingMs(longFrames: LongFrameEntry[]): number {
	return longFrames.reduce(
		(total, entry) => total + (entry.blockingDuration ?? entry.duration),
		0,
	);
}

export function summarize(
	frames: number[],
	longFrames: LongFrameEntry[] = [],
): FrameMetrics {
	const intervals = intervalsFor(frames);
	const durationMs =
		frames.length > 1 ? frames[frames.length - 1] - frames[0] : 0;
	const droppedFrames = intervals.reduce(
		(total, interval) => total + droppedFramesForInterval(interval),
		0,
	);
	const expectedFrames = intervals.length + droppedFrames;

	return {
		frameCount: frames.length,
		durationMs,
		averageFps: durationMs > 0 ? (intervals.length / durationMs) * 1000 : 0,
		p50IntervalMs: percentile(intervals, 50),
		p95IntervalMs: percentile(intervals, 95),
		p99IntervalMs: percentile(intervals, 99),
		longestIntervalMs: intervals.length > 0 ? Math.max(...intervals) : 0,
		droppedFrames,
		droppedFramePercent:
			expectedFrames > 0 ? (droppedFrames / expectedFrames) * 100 : 0,
		longFrameBlockingMs: longFrameBlockingMs(longFrames),
	};
}
