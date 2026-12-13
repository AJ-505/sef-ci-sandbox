import type { Severity } from "@convex/constants";
import { mostSevereFirst } from "@convex/severity";
import {
	type Arc,
	BAR_IN,
	BAR_REACH,
	bars,
	blend,
	CENTER,
	easeInOut,
	easeOut,
	folded,
	GALAXY,
	HOLE,
	middle,
	polar,
	RING_IN,
	RING_OUT,
	sector,
	seeds,
	spread,
	VIEW,
	weekAt,
	zoom,
} from "@/overview/geometry";

export type OrbitInput = {
	contacts: number[];
	weekly: number[][];
	touched: number[][];
	risks: Severity[];
	tones: string[];
};

export type OrbitParts = {
	svg: SVGSVGElement;
	canvas: HTMLCanvasElement;
	wedges: SVGPathElement[];
	bars: SVGPathElement[];
	marker: SVGPathElement;
};

export type OrbitPick = { wedge: number } | { student: number };

export type OrbitEvents = {
	student: (index: number, at: { x: number; y: number } | null) => void;
	week: (index: number) => void;
	pick: (target: OrbitPick) => void;
};

export type OrbitEngine = {
	focus: (index: number) => void;
	hover: (index: number) => void;
	destroy: () => void;
};

type Tween<T> = { from: T; to: T; start: number; duration: number; ease: (progress: number) => number };

const RISK_ALPHA: Record<Severity, number> = { critical: 1, high: 0.95, medium: 0.8, low: 0.42 };
const ZOOM_MS = 760;
const INTRO_MS = 1150;
const LIGHT_MS = 260;
const THREAD_CAP = 320;

function reducedMotion(): boolean {
	return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function cssColor(name: string): string {
	return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "#2458f0";
}

function ranking(risks: Severity[]): number[] {
	const ranks = new Array<number>(risks.length);
	[...risks.keys()]
		.sort((a, b) => mostSevereFirst(risks[a], risks[b]) || a - b)
		.forEach((index, rank) => {
			ranks[index] = rank;
		});
	return ranks;
}

function dotSize(count: number): number {
	const area = Math.PI * (GALAXY * GALAXY - HOLE * HOLE);
	return Math.max(1.6, Math.min(6.5, Math.sqrt(area / Math.max(1, count)) * 0.31));
}

export function createOrbit(
	parts: OrbitParts,
	input: OrbitInput,
	events: OrbitEvents,
	entrance: boolean,
): OrbitEngine {
	const { svg, canvas, wedges, marker } = parts;
	const context = canvas.getContext("2d");
	const base = spread(input.contacts, input.weekly);
	const ranks = ranking(input.risks);
	const ringed = seeds(input.risks.length);
	const spots = ranks.map((rank) => ringed[rank]);
	const touchedSets = input.touched.map((list) => new Set(list));
	const radius = dotSize(input.risks.length);
	const calm = reducedMotion();
	const still = calm || !entrance;

	let arcs: Arc[] = still ? base : folded(base);
	let arcTween: Tween<Arc[]> | null = still
		? null
		: { from: arcs, to: base, start: performance.now(), duration: INTRO_MS, ease: easeOut };
	let intro = still ? 1 : 0;
	const introStart = performance.now();
	let focused = -1;
	let hovered = -1;
	let lit = -1;
	let light = 0;
	let lightTween: Tween<number> | null = null;
	let palette = readPalette();
	let scale = 1;
	let raf = 0;
	let pointerRaf = 0;
	let pending: PointerEvent | null = null;
	let student = -1;
	let week = -1;

	function readPalette() {
		return {
			risk: {
				low: cssColor("--accent"),
				medium: cssColor("--risk-medium"),
				high: cssColor("--risk-high"),
				critical: cssColor("--risk-critical"),
			} satisfies Record<Severity, string>,
			tones: input.tones.map(cssColor),
			ink: cssColor("--ink"),
		};
	}

	function size() {
		const box = canvas.getBoundingClientRect();
		const ratio = Math.min(2, window.devicePixelRatio || 1);
		const pixels = Math.max(1, Math.round(box.width * ratio));
		if (canvas.width !== pixels) {
			canvas.width = pixels;
			canvas.height = pixels;
		}
		scale = pixels / VIEW;
	}

	function paintArcs() {
		arcs.forEach((arc, index) => {
			wedges[index]?.setAttribute("d", sector(RING_IN, RING_OUT, arc.start, arc.end));
			parts.bars[index]?.setAttribute("d", bars(arc, input.weekly[index]));
		});
	}

	function paintThreads(target: number, strength: number) {
		if (!context || focused >= 0 || strength <= 0.01) return;
		const angle = middle(arcs[target]);
		const [ax, ay] = polar(RING_IN - 6, angle);
		const [cx, cy] = polar(HOLE * 0.6, angle);
		const list = input.touched[target];
		const stride = Math.max(1, Math.ceil(list.length / THREAD_CAP));
		context.save();
		context.beginPath();
		context.rect(0, 0, VIEW, VIEW);
		context.arc(CENTER, CENTER, HOLE - 10, 0, Math.PI * 2, true);
		context.clip();
		context.globalAlpha = 0.16 * strength;
		context.strokeStyle = palette.tones[target];
		context.lineWidth = 0.9;
		context.beginPath();
		for (let at = 0; at < list.length; at += stride) {
			const spot = spots[list[at]];
			if (!spot) continue;
			context.moveTo(ax, ay);
			context.quadraticCurveTo(cx, cy, spot[0], spot[1]);
		}
		context.stroke();
		context.restore();
	}

	function paintGalaxy() {
		if (!context) return;
		context.setTransform(scale, 0, 0, scale, 0, 0);
		context.clearRect(0, 0, VIEW, VIEW);
		const set = lit >= 0 ? touchedSets[lit] : null;
		if (lit >= 0) paintThreads(lit, light);
		const shown = intro >= 1 ? input.risks.length : intro * input.risks.length * 1.25;
		const dim = set ? 1 - light * 0.8 : 1;

		for (const risk of ["low", "medium", "high", "critical"] as const) {
			context.fillStyle = palette.risk[risk];
			context.globalAlpha = RISK_ALPHA[risk] * dim;
			context.beginPath();
			input.risks.forEach((value, index) => {
				if (value !== risk || (set?.has(index) && light > 0.02)) return;
				const rank = ranks[index];
				if (rank > shown) return;
				const grow = Math.min(1, (shown - rank) / 40);
				const [x, y] = spots[index];
				context.moveTo(x + radius * grow, y);
				context.arc(x, y, radius * grow, 0, Math.PI * 2);
			});
			context.fill();
		}

		if (set && light > 0.02) {
			context.globalAlpha = 0.35 + light * 0.65;
			context.fillStyle = palette.tones[lit];
			context.beginPath();
			const swell = radius * (1 + light * 0.3);
			for (const index of set) {
				const spot = spots[index];
				if (!spot) continue;
				context.moveTo(spot[0] + swell, spot[1]);
				context.arc(spot[0], spot[1], swell, 0, Math.PI * 2);
			}
			context.fill();
		}

		if (student >= 0 && spots[student]) {
			const [x, y] = spots[student];
			context.globalAlpha = 1;
			context.strokeStyle = palette.ink;
			context.lineWidth = 2;
			context.beginPath();
			context.arc(x, y, radius + 4, 0, Math.PI * 2);
			context.stroke();
		}
		context.globalAlpha = 1;
	}

	function step<T>(tween: Tween<T>, now: number): number {
		return Math.min(1, (now - tween.start) / tween.duration);
	}

	function tick(now: number) {
		raf = 0;
		let busy = false;
		if (arcTween) {
			const progress = step(arcTween, now);
			arcs = blend(arcTween.from, arcTween.to, arcTween.ease(progress));
			paintArcs();
			if (progress < 1) busy = true;
			else arcTween = null;
		}
		if (intro < 1) {
			intro = Math.min(1, (now - introStart) / INTRO_MS);
			busy = busy || intro < 1;
		}
		if (lightTween) {
			const progress = step(lightTween, now);
			light = lightTween.from + (lightTween.to - lightTween.from) * lightTween.ease(progress);
			if (progress < 1) busy = true;
			else {
				lightTween = null;
				if (light === 0) lit = -1;
			}
		}
		paintGalaxy();
		if (busy) raf = requestAnimationFrame(tick);
	}

	function kick() {
		if (!raf) raf = requestAnimationFrame(tick);
	}

	function mark(target: number) {
		wedges.forEach((wedge, index) => {
			wedge.parentElement?.toggleAttribute("data-on", index === target);
		});
		wedges[0]?.parentElement?.parentElement?.toggleAttribute("data-lit", target >= 0 && focused < 0);
	}

	function relight() {
		const target = focused >= 0 ? focused : hovered;
		mark(target);
		if (target === lit && lightTween?.to !== 0) return;
		if (target >= 0) {
			const from = lit >= 0 && lit !== target ? 0.25 : light;
			lit = target;
			light = from;
			lightTween = calm ? null : { from, to: 1, start: performance.now(), duration: LIGHT_MS, ease: easeOut };
			if (calm) light = 1;
		} else if (lit >= 0) {
			lightTween = calm ? null : { from: light, to: 0, start: performance.now(), duration: LIGHT_MS, ease: easeOut };
			if (calm) {
				light = 0;
				lit = -1;
			}
		}
		kick();
	}

	function focus(index: number) {
		if (index === focused) return;
		focused = index;
		const target = index >= 0 ? zoom(base, index, input.weekly[index]) : base;
		marker.setAttribute("d", "");
		week = -1;
		events.week(-1);
		if (calm) {
			arcs = target;
			arcTween = null;
			paintArcs();
		} else {
			arcTween = { from: arcs, to: target, start: performance.now(), duration: ZOOM_MS, ease: easeInOut };
		}
		relight();
	}

	function hover(index: number) {
		if (index === hovered) return;
		hovered = index;
		relight();
	}

	function toView(event: PointerEvent): [number, number] {
		const box = svg.getBoundingClientRect();
		return [((event.clientX - box.left) / box.width) * VIEW, ((event.clientY - box.top) / box.height) * VIEW];
	}

	function nearestStudent(x: number, y: number): number {
		const reach = (radius + 5) ** 2;
		let best = -1;
		let bestDistance = reach;
		spots.forEach(([sx, sy], index) => {
			const distance = (sx - x) ** 2 + (sy - y) ** 2;
			if (distance < bestDistance) {
				bestDistance = distance;
				best = index;
			}
		});
		return best;
	}

	function settlePointer() {
		pointerRaf = 0;
		const event = pending;
		if (!event) return;
		const [x, y] = toView(event);
		const distance = Math.hypot(x - CENTER, y - CENTER);

		const nextStudent = distance <= GALAXY + radius + 4 && distance >= HOLE - radius - 4 ? nearestStudent(x, y) : -1;
		if (nextStudent !== student) {
			student = nextStudent;
			svg.style.cursor = student >= 0 ? "pointer" : "";
			const box = svg.getBoundingClientRect();
			events.student(student, student >= 0 ? { x: event.clientX - box.left, y: event.clientY - box.top } : null);
			kick();
		}

		if (focused < 0) return;
		const inClock = distance >= RING_IN - 12 && distance <= BAR_IN + BAR_REACH + 26;
		const nextWeek = inClock ? weekAt(Math.atan2(y - CENTER, x - CENTER), input.weekly[focused].length) : -1;
		if (nextWeek === week) return;
		week = nextWeek;
		if (week < 0) marker.setAttribute("d", "");
		else {
			const arc = arcs[focused];
			const slot = (arc.end - arc.start) / input.weekly[focused].length;
			const from = arc.start + slot * week;
			marker.setAttribute("d", sector(RING_IN - 8, BAR_IN + BAR_REACH + 18, from, from + slot));
		}
		events.week(week);
	}

	function onMove(event: PointerEvent) {
		pending = event;
		if (!pointerRaf) pointerRaf = requestAnimationFrame(settlePointer);
	}

	function onLeave() {
		pending = null;
		if (student >= 0) {
			student = -1;
			svg.style.cursor = "";
			events.student(-1, null);
			kick();
		}
		if (week >= 0) {
			week = -1;
			marker.setAttribute("d", "");
			events.week(-1);
		}
	}

	function onClick(event: MouseEvent) {
		const slice = (event.target as Element).closest("[data-key]");
		const wedge = slice ? wedges.findIndex((path) => path.parentElement === slice) : -1;
		if (wedge >= 0) events.pick({ wedge });
		else if (student >= 0) events.pick({ student });
	}

	function repaint() {
		palette = readPalette();
		size();
		kick();
	}

	const resize = new ResizeObserver(() => {
		size();
		kick();
	});
	resize.observe(canvas);
	const themeWatch = new MutationObserver(repaint);
	themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
	svg.addEventListener("pointermove", onMove, { passive: true });
	svg.addEventListener("pointerleave", onLeave);
	svg.addEventListener("click", onClick);
	size();
	paintArcs();
	kick();

	return {
		focus,
		hover,
		destroy() {
			cancelAnimationFrame(raf);
			cancelAnimationFrame(pointerRaf);
			resize.disconnect();
			themeWatch.disconnect();
			svg.removeEventListener("pointermove", onMove);
			svg.removeEventListener("pointerleave", onLeave);
			svg.removeEventListener("click", onClick);
		},
	};
}
