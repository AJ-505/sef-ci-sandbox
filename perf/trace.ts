export interface TraceEvent {
	name: string;
	ph: string;
	ts: number;
	dur?: number;
	pid: number;
	tid: number;
	args?: { name?: string };
}

export interface Hotspot {
	thread: string;
	name: string;
	selfMs: number;
	count: number;
}

export const TRACE_CATEGORIES = [
	"toplevel",
	"blink",
	"cc",
	"viz",
	"gpu",
	"devtools.timeline",
	"disabled-by-default-devtools.timeline",
];

type Span = { name: string; start: number; end: number; children: number };

function threadNames(events: TraceEvent[]): Map<string, string> {
	const names = new Map<string, string>();
	for (const event of events) {
		if (event.ph === "M" && event.name === "thread_name" && event.args?.name) {
			names.set(`${event.pid}:${event.tid}`, event.args.name.replace(/\d+$/, ""));
		}
	}
	return names;
}

function selfTimes(spans: TraceEvent[]): Array<{ name: string; self: number }> {
	const ordered = [...spans].sort((a, b) => a.ts - b.ts || (b.dur ?? 0) - (a.dur ?? 0));
	const stack: Span[] = [];
	const closed: Span[] = [];
	for (const event of ordered) {
		const span = { name: event.name, start: event.ts, end: event.ts + (event.dur ?? 0), children: 0 };
		while (stack.length > 0 && stack[stack.length - 1].end <= span.start) closed.push(stack.pop() as Span);
		const parent = stack[stack.length - 1];
		if (parent) parent.children += span.end - span.start;
		stack.push(span);
	}
	closed.push(...stack);
	return closed.map((span) => ({ name: span.name, self: Math.max(0, span.end - span.start - span.children) }));
}

export function hotspots(events: TraceEvent[], limit = 12): Hotspot[] {
	const names = threadNames(events);
	const byThread = new Map<string, TraceEvent[]>();
	for (const event of events) {
		if (event.ph !== "X" || !event.dur) continue;
		const key = `${event.pid}:${event.tid}`;
		const list = byThread.get(key) ?? [];
		list.push(event);
		byThread.set(key, list);
	}
	const totals = new Map<string, Hotspot>();
	for (const [key, spans] of byThread) {
		const thread = names.get(key) ?? key;
		for (const { name, self } of selfTimes(spans)) {
			const id = `${thread}\u0000${name}`;
			const entry = totals.get(id) ?? { thread, name, selfMs: 0, count: 0 };
			entry.selfMs += self / 1000;
			entry.count += 1;
			totals.set(id, entry);
		}
	}
	return [...totals.values()].sort((a, b) => b.selfMs - a.selfMs).slice(0, limit);
}

export function hotspotTable(scene: string, spots: Hotspot[]): string {
	return [
		`Where the time went in ${scene} (self time, one traced run)`,
		"",
		"| Thread | Event | Self (ms) | Count |",
		"| --- | --- | --- | --- |",
		...spots.map((spot) => `| ${spot.thread} | ${spot.name} | ${spot.selfMs.toFixed(1)} | ${spot.count} |`),
		"",
	].join("\n");
}
