import { TOUCHPOINT_LABELS, type TouchpointKey } from "@convex/constants";
import { ArrowLeft, ArrowRight } from "@phosphor-icons/react";
import { Link, useNavigate } from "@tanstack/react-router";
import type { FunctionReturnType } from "convex/server";
import { useEffect, useMemo, useRef, useState } from "react";
import { cx } from "@/design-system/ui";
import { formatNumber } from "@/lib/format";
import type { api } from "@/lib/queries";
import { RISK_TEXT } from "@/lib/risk";
import { TOUCHPOINT_ICON, TOUCHPOINT_TONE } from "@/lib/touchpoints";
import {
	BAR_IN,
	BAR_REACH,
	CENTER,
	GALAXY,
	HOLE,
	LABEL,
	middle,
	polar,
	separate,
	spread,
	VIEW,
} from "@/overview/geometry";
import { createOrbit, type OrbitEngine, type OrbitPick } from "@/overview/orbit";
import { createStore, useStore } from "@/shell/store";

export type Pulse = FunctionReturnType<typeof api.pulse.pulse>;
export type PulseTouchpoint = Pulse["touchpoints"][number];

export const hoveredTouchpoint = createStore<TouchpointKey | null>(null);
const hoveredWeek = createStore(-1);
const hoveredStudent = createStore<{ index: number; x: number; y: number } | null>(null);
let entered = false;

const TAU = Math.PI * 2;
const START = -Math.PI / 2;
const PILL_GAP = 0.215;

function percent(value: number): string {
	return `${(value / VIEW) * 100}%`;
}

function tone(key: TouchpointKey): string {
	return `var(--tone-${TOUCHPOINT_TONE[key]})`;
}

function signature(pulse: Pulse): string {
	return `${pulse.students.length}:${pulse.touchpoints.map((point) => point.contacts).join(",")}:${pulse.day}`;
}

function useHeld<T>(value: T, key: string): T {
	const [held, setHeld] = useState({ key, value });
	if (held.key === key) return held.value;
	setHeld({ key, value });
	return value;
}

export function Orbit({
	pulse,
	focus,
	onFocus,
}: {
	pulse: Pulse;
	focus: TouchpointKey | null;
	onFocus: (key: TouchpointKey | null) => void;
}) {
	const svg = useRef<SVGSVGElement>(null);
	const canvas = useRef<HTMLCanvasElement>(null);
	const marker = useRef<SVGPathElement>(null);
	const wedges = useRef<SVGPathElement[]>([]);
	const bars = useRef<SVGPathElement[]>([]);
	const engine = useRef<OrbitEngine | null>(null);
	const navigate = useNavigate();
	const keys = pulse.touchpoints.map((point) => point.key);
	const focusIndex = focus ? keys.indexOf(focus) : -1;
	const focusRef = useRef(focusIndex);
	focusRef.current = focusIndex;
	const held = useHeld(pulse, signature(pulse));
	const pick = useRef<(target: OrbitPick) => void>(() => {});
	pick.current = (target) => {
		if ("wedge" in target) {
			const key = keys[target.wedge];
			if (key) onFocus(focus === key ? null : key);
			return;
		}
		const student = pulse.students[target.student];
		if (student) void navigate({ to: "/students/$studentId", params: { studentId: student._id } });
	};

	useEffect(() => {
		const data = held;
		const svgElement = svg.current;
		const canvasElement = canvas.current;
		const markerElement = marker.current;
		if (!svgElement || !canvasElement || !markerElement) return;
		const order = data.touchpoints.map((point) => point.key);
		const created = createOrbit(
			{
				svg: svgElement,
				canvas: canvasElement,
				wedges: wedges.current,
				bars: bars.current,
				marker: markerElement,
			},
			{
				contacts: data.touchpoints.map((point) => point.contacts),
				weekly: data.touchpoints.map((point) => point.weekly),
				touched: data.touchpoints.map((point) => point.touched),
				risks: data.students.map((student) => student.risk),
				tones: data.touchpoints.map((point) => `--tone-${TOUCHPOINT_TONE[point.key]}`),
			},
			{
				student: (index, at) => hoveredStudent.set(index >= 0 && at ? { index, ...at } : null),
				week: (index) => hoveredWeek.set(index),
				pick: (target) => pick.current(target),
			},
			!entered,
		);
		entered = true;
		engine.current = created;
		created.focus(focusRef.current);
		const unsubscribe = hoveredTouchpoint.subscribe(() => {
			const key = hoveredTouchpoint.get();
			created.hover(key ? order.indexOf(key) : -1);
		});
		return () => {
			unsubscribe();
			created.destroy();
			engine.current = null;
			hoveredStudent.set(null);
			hoveredWeek.set(-1);
		};
	}, [held]);

	useEffect(() => {
		engine.current?.focus(focusIndex);
	}, [focusIndex]);

	useEffect(() => () => hoveredTouchpoint.set(null), []);

	const pills = useMemo(() => {
		const base = spread(
			held.touchpoints.map((point) => point.contacts),
			held.touchpoints.map((point) => point.weekly),
		);
		const angles = separate(base.map(middle), PILL_GAP);
		return held.touchpoints.map((point, index) => ({ key: point.key, angle: angles[index] }));
	}, [held]);

	return (
		<div className="orbit" data-zoomed={focusIndex >= 0 || undefined}>
			<canvas ref={canvas} className="orbit-galaxy" aria-hidden />
			<svg
				ref={svg}
				viewBox={`0 0 ${VIEW} ${VIEW}`}
				className="orbit-svg"
				role="img"
				aria-label="Touchpoints around the student body. Each wedge is one touchpoint, sized by contacts. The bars show the last twelve weeks."
				onPointerOver={(event) => {
					const key = (event.target as Element).closest<SVGElement>("[data-key]")?.dataset.key;
					if (key && focusIndex < 0) hoveredTouchpoint.set(key as TouchpointKey);
				}}
				onPointerOut={(event) => {
					const next = (event.relatedTarget as Element | null)?.closest?.("[data-key]");
					if (!next) hoveredTouchpoint.set(null);
				}}
			>
				<defs>
					<radialGradient id="orbit-core-glow">
						<stop offset="0%" stopColor="var(--accent)" stopOpacity="0.22" />
						<stop offset="70%" stopColor="var(--accent)" stopOpacity="0.04" />
						<stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
					</radialGradient>
				</defs>
				<circle cx={CENTER} cy={CENTER} r={GALAXY + 26} fill="url(#orbit-core-glow)" />
				<circle cx={CENTER} cy={CENTER} r={HOLE - 14} className="orbit-guide" />
				<circle cx={CENTER} cy={CENTER} r={GALAXY + 16} className="orbit-guide" />
				<circle cx={CENTER} cy={CENTER} r={BAR_IN + BAR_REACH + 8} className="orbit-guide orbit-guide-dash" />
				<path ref={marker} className="orbit-marker" />
				<g className="orbit-ring">
					{pulse.touchpoints.map((point, index) => (
						<g key={point.key} data-key={point.key} style={{ color: tone(point.key) }} className="orbit-slice">
							<path
								ref={(element) => {
									if (element) bars.current[index] = element;
								}}
								className="orbit-bars"
							/>
							<path
								ref={(element) => {
									if (element) wedges.current[index] = element;
								}}
								className="orbit-wedge"
							/>
						</g>
					))}
				</g>
				<WeekTicks pulse={pulse} focusIndex={focusIndex} />
			</svg>
			{pills.map(({ key, angle }, index) => (
				<Pill
					key={key}
					point={key}
					angle={angle}
					order={index}
					hidden={focusIndex >= 0}
					onFocus={onFocus}
				/>
			))}
			<Core pulse={pulse} focusIndex={focusIndex} onFocus={onFocus} />
			<StudentTip pulse={pulse} />
		</div>
	);
}

const LEGEND = [
	{ risk: "critical", label: "Critical" },
	{ risk: "high", label: "High" },
	{ risk: "medium", label: "Medium" },
	{ risk: "low", label: "Low" },
] as const;

export function OrbitLegend({ zoomed }: { zoomed: boolean }) {
	return (
		<div className="orbit-legend">
			<p className="eyebrow">Each dot is a student</p>
			<ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
				{LEGEND.map(({ risk, label }) => (
					<li key={risk} className="flex items-center gap-1.5 text-[11.5px] text-ink-soft">
						<span className="size-2 rounded-full" style={{ background: risk === "low" ? "var(--accent)" : `var(--risk-${risk})`, opacity: risk === "low" ? 0.5 : 1 }} />
						{label}
					</li>
				))}
			</ul>
			<p className="mt-3 text-[11.5px] leading-relaxed text-muted">
				Each wedge is a touchpoint, sized by use. The bars show the last 12 weeks.
			</p>
			<p className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-faint">
				{zoomed ? (
					<>
						<span className="kbd">←</span>
						<span className="kbd">→</span>
						next touchpoint
						<span className="kbd ml-1">Esc</span>
						back
					</>
				) : (
					"Click a wedge to zoom in. Click a dot to open a student."
				)}
			</p>
		</div>
	);
}

function Pill({
	point,
	angle,
	order,
	hidden,
	onFocus,
}: {
	point: TouchpointKey;
	angle: number;
	order: number;
	hidden: boolean;
	onFocus: (key: TouchpointKey) => void;
}) {
	const on = useStore(hoveredTouchpoint) === point;
	const [x, y] = polar(LABEL, angle);
	const Icon = TOUCHPOINT_ICON[point];
	return (
		<button
			type="button"
			className="orbit-pill"
			data-on={on || undefined}
			style={{ left: percent(x), top: percent(y), color: tone(point), "--i": order } as React.CSSProperties}
			onPointerEnter={() => hoveredTouchpoint.set(point)}
			onPointerLeave={() => hoveredTouchpoint.set(null)}
			onFocus={() => hoveredTouchpoint.set(point)}
			onBlur={() => hoveredTouchpoint.set(null)}
			onClick={() => onFocus(point)}
			tabIndex={hidden ? -1 : 0}
			aria-label={`Zoom into ${TOUCHPOINT_LABELS[point]}`}
		>
			<Icon size={15} weight="duotone" />
		</button>
	);
}

function WeekTicks({ pulse, focusIndex }: { pulse: Pulse; focusIndex: number }) {
	const week = useStore(hoveredWeek);
	const weeks = pulse.touchpoints[0]?.weekly.length ?? 12;
	return (
		<g className="orbit-weeks" aria-hidden>
			{Array.from({ length: weeks }, (_, index) => {
				const semesterWeek = pulse.week - (weeks - 1 - index);
				const [x, y] = polar(LABEL - 6, START + ((index + 0.5) / weeks) * TAU);
				return (
					<text
						key={semesterWeek}
						x={x}
						y={y}
						textAnchor="middle"
						dominantBaseline="central"
						className={cx("orbit-week", week === index && focusIndex >= 0 && "orbit-week-on")}
					>
						{semesterWeek > 0 ? `W${semesterWeek}` : "·"}
					</text>
				);
			})}
		</g>
	);
}

function Core({
	pulse,
	focusIndex,
	onFocus,
}: {
	pulse: Pulse;
	focusIndex: number;
	onFocus: (key: TouchpointKey | null) => void;
}) {
	const hovered = useStore(hoveredTouchpoint);
	const week = useStore(hoveredWeek);
	const focused = focusIndex >= 0 ? pulse.touchpoints[focusIndex] : undefined;
	const shown = focused ?? pulse.touchpoints.find((point) => point.key === hovered);

	if (focused) {
		return (
			<div className="orbit-core" data-mode="focus">
				<FocusCore pulse={pulse} point={focused} week={week} />
				<div className="mt-2 flex items-center gap-1.5">
					<button type="button" onClick={() => onFocus(null)} className="orbit-core-button">
						<ArrowLeft size={12} weight="bold" />
						All
					</button>
					<Link
						to="/touchpoints/$source"
						params={{ source: focused.key }}
						className="orbit-core-button orbit-core-button-strong"
					>
						Open
						<ArrowRight size={12} weight="bold" />
					</Link>
				</div>
			</div>
		);
	}

	if (shown) {
		const Icon = TOUCHPOINT_ICON[shown.key];
		return (
			<div className="orbit-core" data-mode="hover" style={{ color: tone(shown.key) }}>
				<Icon size={22} weight="duotone" />
				<p className="orbit-core-title">{TOUCHPOINT_LABELS[shown.key]}</p>
				<p className="display orbit-core-number text-ink">{formatNumber(shown.contacts)}</p>
				<p className="orbit-core-caption">
					contacts · {formatNumber(shown.students)} students
				</p>
				<Change value={shown.change} />
			</div>
		);
	}

	const total = pulse.touchpoints.reduce((sum, point) => sum + point.contacts, 0);
	return (
		<div className="orbit-core" data-mode="rest">
			<p className="eyebrow">Week {pulse.week}</p>
			<p className="display orbit-core-number text-ink">{formatNumber(pulse.students.length)}</p>
			<p className="orbit-core-caption">students</p>
			<p className="orbit-core-caption mt-1 text-ink-soft">
				{formatNumber(total)} contacts in 12 weeks
			</p>
		</div>
	);
}

function FocusCore({ pulse, point, week }: { pulse: Pulse; point: PulseTouchpoint; week: number }) {
	const Icon = TOUCHPOINT_ICON[point.key];
	const weeks = point.weekly.length;
	if (week >= 0) {
		const semesterWeek = pulse.week - (weeks - 1 - week);
		return (
			<>
				<p className="eyebrow" style={{ color: tone(point.key) }}>
					{semesterWeek > 0 ? `Week ${semesterWeek}` : "Before term"}
				</p>
				<p className="display orbit-core-number text-ink">{formatNumber(point.weekly[week] ?? 0)}</p>
				<p className="orbit-core-caption">contacts that week</p>
			</>
		);
	}
	return (
		<>
			<span style={{ color: tone(point.key) }}>
				<Icon size={22} weight="duotone" />
			</span>
			<p className="orbit-core-title" style={{ color: tone(point.key) }}>
				{TOUCHPOINT_LABELS[point.key]}
			</p>
			<p className="display orbit-core-number text-ink">{formatNumber(point.contacts)}</p>
			<p className="orbit-core-caption">
				contacts · {formatNumber(point.students)} students
			</p>
			{point.records30 > 0 ? (
				<p className="orbit-core-caption">
					{formatNumber(point.records30)} records in 30 days
					{point.flagged30 > 0 ? (
						<span className="text-risk-high"> · {formatNumber(point.flagged30)} serious</span>
					) : null}
				</p>
			) : null}
		</>
	);
}

function Change({ value }: { value: number | null }) {
	if (value === null) return <p className="orbit-core-caption">New this month</p>;
	if (value === 0) return <p className="orbit-core-caption">Same as the month before</p>;
	return (
		<p className="orbit-core-caption font-medium text-ink-soft">
			{value > 0 ? `Up ${value}%` : `Down ${-value}%`} on the month before
		</p>
	);
}

function StudentTip({ pulse }: { pulse: Pulse }) {
	const picked = useStore(hoveredStudent);
	const student = picked ? pulse.students[picked.index] : undefined;
	if (!picked || !student) return null;
	return (
		<div className="orbit-tip" style={{ left: picked.x, top: picked.y }}>
			<p className="truncate text-[12.5px] font-medium text-ink">{student.fullName}</p>
			<p className="truncate text-[11px] text-muted">
				{student.school} · Year {student.yearOfStudy}
			</p>
			<p className="mt-0.5 flex items-center gap-2 text-[11px]">
				<span className={cx("font-medium capitalize", RISK_TEXT[student.risk])}>{student.risk} risk</span>
				<span className="text-muted">Employability {student.employability}</span>
			</p>
		</div>
	);
}
