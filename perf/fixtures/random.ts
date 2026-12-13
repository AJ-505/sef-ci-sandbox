import type { Severity } from "@convex/constants";

export function random(seed: number) {
	let state = seed;
	return () => {
		state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296;
		return state / 4_294_967_296;
	};
}

export function pick<T>(next: () => number, list: readonly T[]): T {
	return list[Math.floor(next() * list.length)];
}

export function severity(roll: number): Severity {
	if (roll < 0.06) return "critical";
	if (roll < 0.3) return "high";
	if (roll < 0.55) return "medium";
	return "low";
}
