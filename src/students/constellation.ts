import type { TouchpointKey } from "@convex/constants";

export const WIDTH = 1000;
export const HEIGHT = 660;
export const CX = 500;
export const CY = 320;
export const CORE = 78;

const RX = 400;
const RY = 238;
const SMALL = 25;
const LARGE = 41;
const GROUP_GAP = 1.75;
const ARROW_GAP = 9;
const HEAD = 12;
const BEND = 0.13;
const LABEL_FLIP = 0.45;
const SAMPLES = 720;
const TAU = Math.PI * 2;

export const ORDER: TouchpointKey[][] = [
	["sis", "careers", "work_study", "mentoring"],
	["residence_life", "student_clubs", "student_council", "sports_rec", "museum_arts", "community_service"],
	["medical_centre", "guidance_counselling", "chaplaincy"],
	["student_affairs", "feedback_surveys"],
];

export type Planet = { key: TouchpointKey; x: number; y: number; r: number; quiet: boolean; above: boolean };

export type Arrow = { d: string; head: string; length: number };

type Point = [number, number];

function onEllipse(t: number): Point {
	return [CX + RX * Math.cos(t), CY + RY * Math.sin(t)];
}

const perimeter = (() => {
	const lengths = [0];
	let previous = onEllipse(-Math.PI / 2);
	for (let step = 1; step <= SAMPLES; step++) {
		const next = onEllipse(-Math.PI / 2 + (step / SAMPLES) * TAU);
		lengths.push(lengths[step - 1] + Math.hypot(next[0] - previous[0], next[1] - previous[1]));
		previous = next;
	}
	return lengths;
})();

export function alongEllipse(fraction: number): Point {
	const total = perimeter[SAMPLES];
	const target = (((fraction % 1) + 1) % 1) * total;
	let low = 0;
	let high = SAMPLES;
	while (high - low > 1) {
		const middle = (low + high) >> 1;
		if (perimeter[middle] < target) low = middle;
		else high = middle;
	}
	const span = perimeter[high] - perimeter[low] || 1;
	const step = low + (target - perimeter[low]) / span;
	return onEllipse(-Math.PI / 2 + (step / SAMPLES) * TAU);
}

export function constellation(points: Array<{ key: TouchpointKey; contacts: number }>): Planet[] {
	const contacts = new Map(points.map((point) => [point.key, point.contacts]));
	const groups = ORDER.map((group) => group.filter((key) => contacts.has(key))).filter((group) => group.length > 0);
	const peak = Math.max(1, ...contacts.values());
	const slots = groups.reduce((sum, group) => sum + group.length - 1 + GROUP_GAP, 0);
	const start = -((groups[0]?.length ?? 1) - 1) / 2;
	const planets: Planet[] = [];
	let cursor = start;
	for (const group of groups) {
		for (const [index, key] of group.entries()) {
			if (index > 0) cursor += 1;
			const count = contacts.get(key) ?? 0;
			const [x, y] = alongEllipse(cursor / slots);
			planets.push({
				key,
				x,
				y,
				r: SMALL + (LARGE - SMALL) * Math.sqrt(count / peak),
				quiet: count === 0,
				above: y < CY - RY * LABEL_FLIP,
			});
		}
		cursor += GROUP_GAP;
	}
	return planets;
}

function quadraticLength(from: Point, control: Point, to: Point): number {
	let length = 0;
	let previous = from;
	for (let step = 1; step <= 16; step++) {
		const t = step / 16;
		const a = (1 - t) * (1 - t);
		const b = 2 * (1 - t) * t;
		const c = t * t;
		const next: Point = [a * from[0] + b * control[0] + c * to[0], a * from[1] + b * control[1] + c * to[1]];
		length += Math.hypot(next[0] - previous[0], next[1] - previous[1]);
		previous = next;
	}
	return length;
}

const round = (value: number) => Math.round(value * 10) / 10;

export function arrow(planet: Planet): Arrow {
	const dx = planet.x - CX;
	const dy = planet.y - CY;
	const distance = Math.hypot(dx, dy) || 1;
	const ux = dx / distance;
	const uy = dy / distance;
	const from: Point = [CX + ux * (CORE + ARROW_GAP), CY + uy * (CORE + ARROW_GAP)];
	const to: Point = [planet.x - ux * (planet.r + ARROW_GAP), planet.y - uy * (planet.r + ARROW_GAP)];
	const span = Math.hypot(to[0] - from[0], to[1] - from[1]);
	const control: Point = [(from[0] + to[0]) / 2 - uy * span * BEND, (from[1] + to[1]) / 2 + ux * span * BEND];
	const tx = to[0] - control[0];
	const ty = to[1] - control[1];
	const tangent = Math.hypot(tx, ty) || 1;
	const along: Point = [tx / tangent, ty / tangent];
	const base: Point = [to[0] - along[0] * HEAD, to[1] - along[1] * HEAD];
	const wing = HEAD * 0.52;
	const left: Point = [base[0] - along[1] * wing, base[1] + along[0] * wing];
	const right: Point = [base[0] + along[1] * wing, base[1] - along[0] * wing];
	return {
		d: `M${round(from[0])} ${round(from[1])}Q${round(control[0])} ${round(control[1])} ${round(base[0])} ${round(base[1])}`,
		head: `M${round(to[0])} ${round(to[1])}L${round(left[0])} ${round(left[1])}L${round(right[0])} ${round(right[1])}Z`,
		length: quadraticLength(from, control, base),
	};
}
