import type { LongFrameEntry } from "./metrics.ts";

export interface PerfRecording {
	frames: number[];
	longFrames: LongFrameEntry[];
}

export interface PerfRecorder {
	start: () => void;
	stop: () => PerfRecording;
}

declare global {
	interface Window {
		__perf?: PerfRecorder;
		__perfReady?: boolean;
		__perfError?: string;
	}
}

export function installPerfRecorder() {
	if (window.__perf) return;

	let frames: number[] = [];
	let longFrames: LongFrameEntry[] = [];
	let running = false;
	let observer: PerformanceObserver | null = null;

	const collect = (entries: PerformanceEntryList) => {
		for (const entry of entries) {
			const blockingDuration = (
				entry as PerformanceEntry & { blockingDuration?: number }
			).blockingDuration;
			longFrames.push({
				duration: entry.duration,
				blockingDuration,
				startTime: entry.startTime,
			});
		}
	};

	const tick = (timestamp: number) => {
		if (!running) return;
		frames.push(timestamp);
		requestAnimationFrame(tick);
	};

	const observeLongFrames = () => {
		if (typeof PerformanceObserver === "undefined") return;
		const supported = PerformanceObserver.supportedEntryTypes ?? [];
		const entryType = supported.includes("long-animation-frame")
			? "long-animation-frame"
			: supported.includes("longtask")
				? "longtask"
				: null;
		if (!entryType) return;
		observer = new PerformanceObserver((list) => collect(list.getEntries()));
		observer.observe({ type: entryType, buffered: false });
	};

	window.__perf = {
		start() {
			frames = [];
			longFrames = [];
			running = true;
			observeLongFrames();
			requestAnimationFrame(tick);
		},
		stop() {
			running = false;
			if (observer) {
				collect(observer.takeRecords());
				observer.disconnect();
				observer = null;
			}
			return { frames: frames.slice(), longFrames: longFrames.slice() };
		},
	};
}
