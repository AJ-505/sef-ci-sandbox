export const VIEW = 1000;
export const CENTER = VIEW / 2;
export const HOLE = 124;
export const GALAXY = 222;
export const RING_IN = 262;
export const RING_OUT = 294;
export const BAR_IN = 304;
export const BAR_REACH = 100;
export const LABEL = 444;

const TAU = Math.PI * 2;
const START = -Math.PI / 2;
const GAP = 0.016;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const FLOOR = 0.42;
const BAR_WIDTH = 0.11;

export type Arc = { start: number; end: number; reach: number };

export function polar(radius: number, angle: number): [number, number] {
	return [CENTER + radius * Math.cos(angle), CENTER + radius * Math.sin(angle)];
}

function fixed(value: number): string {
	return value.toFixed(1);
}

export function sector(inner: number, outer: number, from: number, to: number): string {
	if (to - from < 0.0005) return "";
	const large = to - from > Math.PI ? 1 : 0;
	const [ax, ay] = polar(outer, from);
	const [bx, by] = polar(outer, to);
	const [cx, cy] = polar(inner, to);
	const [dx, dy] = polar(inner, from);
	return `M${fixed(ax)} ${fixed(ay)}A${outer} ${outer} 0 ${large} 1 ${fixed(bx)} ${fixed(by)}L${fixed(cx)} ${fixed(cy)}A${inner} ${inner} 0 ${large} 0 ${fixed(dx)} ${fixed(dy)}Z`;
}

export function bars(arc: Arc, weekly: number[]): string {
	const span = arc.end - arc.start;
	if (span < 0.002 || weekly.length === 0) return "";
	const slot = span / weekly.length;
	const width = Math.min(slot * 0.66, BAR_WIDTH);
	const inset = (slot - width) / 2;
	let path = "";
	weekly.forEach((value, week) => {
		const from = arc.start + slot * week + inset;
		const length = Math.max(2, value * arc.reach * BAR_REACH);
		path += sector(BAR_IN, BAR_IN + length, from, from + width);
	});
	return path;
}

export function spread(contacts: number[], weekly: number[][]): Arc[] {
	const weights = contacts.map((count) => Math.sqrt(Math.max(count, 0)) + 0.001);
	const total = weights.reduce((sum, weight) => sum + weight, 0);
	const free = TAU - GAP * contacts.length;
	const peak = Math.max(1, ...weekly.flat());
	let cursor = START;
	return weights.map((weight, index) => {
		const span = (free * weight) / total;
		const own = Math.max(1, ...(weekly[index] ?? []));
		const reach = (FLOOR + (1 - FLOOR) * Math.sqrt(own / peak)) / own;
		const arc = { start: cursor + GAP / 2, end: cursor + GAP / 2 + span, reach };
		cursor += span + GAP;
		return arc;
	});
}

export function zoom(base: Arc[], focus: number, weekly: number[]): Arc[] {
	const peak = Math.max(1, ...weekly);
	return base.map((arc, index) => {
		if (index === focus) {
			return { start: START + GAP, end: START + TAU - GAP, reach: 1 / peak };
		}
		const edge = index < focus ? START + GAP : START + TAU - GAP;
		return { start: edge, end: edge, reach: arc.reach };
	});
}

export function folded(base: Arc[]): Arc[] {
	return base.map((arc) => ({ start: arc.start, end: arc.start, reach: 0 }));
}

export function blend(from: Arc[], to: Arc[], progress: number): Arc[] {
	return to.map((arc, index) => {
		const origin = from[index] ?? arc;
		return {
			start: origin.start + (arc.start - origin.start) * progress,
			end: origin.end + (arc.end - origin.end) * progress,
			reach: origin.reach + (arc.reach - origin.reach) * progress,
		};
	});
}

export function middle(arc: Arc): number {
	return (arc.start + arc.end) / 2;
}

export function seeds(count: number): Array<[number, number]> {
	return Array.from({ length: count }, (_, index) => {
		const share = (index + 0.5) / Math.max(1, count);
		const radius = Math.sqrt(HOLE * HOLE + (GALAXY * GALAXY - HOLE * HOLE) * share);
		return polar(radius, index * GOLDEN);
	});
}

export function weekAt(angle: number, weeks: number): number {
	const turn = (((angle - START) % TAU) + TAU) % TAU;
	return Math.min(weeks - 1, Math.floor((turn / TAU) * weeks));
}

export function easeOut(progress: number): number {
	return 1 - (1 - progress) ** 4;
}

export function easeInOut(progress: number): number {
	return progress < 0.5 ? 8 * progress ** 4 : 1 - (-2 * progress + 2) ** 4 / 2;
}

export function separate(angles: number[], gap: number): number[] {
	const placed = [...angles];
	const count = placed.length;
	if (count < 2 || gap * count >= TAU) return placed;
	for (let round = 0; round < 80; round++) {
		let moved = false;
		for (let index = 0; index < count; index++) {
			const next = (index + 1) % count;
			const wrap = next === 0 ? TAU : 0;
			const space = placed[next] + wrap - placed[index];
			if (space >= gap - 1e-6) continue;
			const push = (gap - space) / 2;
			placed[index] -= push;
			placed[next] += push;
			moved = true;
		}
		if (!moved) break;
	}
	return placed;
}
