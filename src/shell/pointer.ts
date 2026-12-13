export type Rect = { left: number; right: number; top: number; bottom: number };

export type Motion = { x: number; y: number; vx: number; vy: number; t: number };

export type Reading = {
	nearBottom: boolean;
	farFromBottom: boolean;
	edge: "left" | "right" | null;
	aimX: number;
};

const SMOOTHING = 0.35;
const LOOK_AHEAD = 170;
const BOTTOM_ZONE = 64;
const BOTTOM_AIM = 26;
const BOTTOM_REACH = 260;
const BOTTOM_LEAVE = 150;
const EDGE_ZONE = 34;
const EDGE_AIM = 6;
const EDGE_REACH = 140;
const MIN_SPEED = 0.25;

export function follow(
	previous: Motion | null,
	x: number,
	y: number,
	t: number,
): Motion {
	if (!previous || t - previous.t > 120 || t <= previous.t) {
		return { x, y, vx: 0, vy: 0, t };
	}
	const dt = t - previous.t;
	const vx = (x - previous.x) / dt;
	const vy = (y - previous.y) / dt;
	return {
		x,
		y,
		t,
		vx: previous.vx + (vx - previous.vx) * SMOOTHING,
		vy: previous.vy + (vy - previous.vy) * SMOOTHING,
	};
}

export function ahead(motion: Motion, ms = LOOK_AHEAD) {
	return { x: motion.x + motion.vx * ms, y: motion.y + motion.vy * ms };
}

function inside(motion: Motion, rect: Rect): boolean {
	return (
		motion.x >= rect.left &&
		motion.x <= rect.right &&
		motion.y >= rect.top &&
		motion.y <= rect.bottom + 4
	);
}

export function read(motion: Motion, rect: Rect): Reading {
	const next = ahead(motion);
	const fromBottom = rect.bottom - motion.y;
	const aimingDown =
		motion.vy > MIN_SPEED &&
		fromBottom < BOTTOM_REACH &&
		next.y > rect.bottom - BOTTOM_AIM;
	const nearBottom =
		inside(motion, rect) && (fromBottom < BOTTOM_ZONE || aimingDown);

	const middle =
		motion.y > rect.top + (rect.bottom - rect.top) * 0.2 &&
		motion.y < rect.bottom - (rect.bottom - rect.top) * 0.2;
	const fromLeft = motion.x - rect.left;
	const fromRight = rect.right - motion.x;
	const aimingLeft =
		motion.vx < -MIN_SPEED && fromLeft < EDGE_REACH && next.x < rect.left + EDGE_AIM;
	const aimingRight =
		motion.vx > MIN_SPEED && fromRight < EDGE_REACH && next.x > rect.right - EDGE_AIM;
	const edge = !middle || !inside(motion, rect)
		? null
		: fromLeft < EDGE_ZONE || aimingLeft
			? "left"
			: fromRight < EDGE_ZONE || aimingRight
				? "right"
				: null;

	return {
		nearBottom,
		farFromBottom: fromBottom > BOTTOM_LEAVE || !inside(motion, rect),
		edge,
		aimX: Math.min(rect.right, Math.max(rect.left, next.x)),
	};
}

export function nearestCenter(centers: number[], x: number): number {
	let best = -1;
	let distance = Number.POSITIVE_INFINITY;
	centers.forEach((center, index) => {
		const gap = Math.abs(center - x);
		if (gap < distance) {
			distance = gap;
			best = index;
		}
	});
	return best;
}
