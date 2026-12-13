import { TOUCHPOINT_LABELS, TOUCHPOINT_SHORT, type TouchpointKey } from "@convex/constants";
import { LockSimple, WarningCircle } from "@phosphor-icons/react";
import type { FunctionReturnType } from "convex/server";
import { useMemo } from "react";
import { cx } from "@/design-system/ui";
import { formatCount, formatNumber, initials, relativeTime } from "@/lib/format";
import type { api } from "@/lib/queries";
import { RISK_BG, RISK_TEXT } from "@/lib/risk";
import { TOUCHPOINT_ICON, touchpointColor } from "@/lib/touchpoints";
import { createStore, useStore } from "@/shell/store";
import { arrow, CORE, CX, CY, constellation, HEIGHT, type Planet, WIDTH } from "@/students/constellation";

export type Journey = NonNullable<FunctionReturnType<typeof api.journey.studentJourney>>;
export type JourneyTouchpoint = Journey["touchpoints"][number];

const DAY = 86_400_000;
const RECENT = 14 * DAY;

export const hoveredPlanet = createStore<TouchpointKey | null>(null);

const at = (value: number, total: number) => `${(value / total) * 100}%`;

export function Constellation({
	journey,
	day,
	open,
	onOpen,
}: {
	journey: Journey;
	day: number;
	open: TouchpointKey | null;
	onOpen: (key: TouchpointKey | null) => void;
}) {
	const planets = useMemo(() => constellation(journey.touchpoints), [journey.touchpoints]);
	const points = useMemo(() => new Map(journey.touchpoints.map((point) => [point.key, point])), [journey.touchpoints]);
	const peak = Math.max(1, ...journey.touchpoints.map((point) => point.contacts));
	const hovered = useStore(hoveredPlanet);
	const lit = open ?? hovered;

	return (
		<div className="constellation" data-lit={lit ? "" : undefined} data-open={open ? "" : undefined}>
			<svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="constellation-svg" aria-hidden="true">
				<defs>
					<radialGradient id="constellation-glow">
						<stop offset="0%" stopColor="var(--accent)" stopOpacity="0.2" />
						<stop offset="60%" stopColor="var(--accent)" stopOpacity="0.05" />
						<stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
					</radialGradient>
				</defs>
				<ellipse cx={CX} cy={CY} rx={CORE * 3.2} ry={CORE * 2.4} fill="url(#constellation-glow)" />
				<ellipse cx={CX} cy={CY} rx={400} ry={238} className="constellation-orbit" />
				<ellipse cx={CX} cy={CY} rx={232} ry={140} className="constellation-orbit constellation-orbit-inner" />
				{planets.map((planet, index) => {
					const point = points.get(planet.key);
					if (!point) return null;
					return (
						<Ray
							key={planet.key}
							planet={planet}
							order={index}
							weight={Math.sqrt(point.contacts / peak)}
							recent={point.lastAt !== null && day - point.lastAt < RECENT}
							on={lit === planet.key}
						/>
					);
				})}
			</svg>
			<Core journey={journey} />
			{planets.map((planet, index) => {
				const point = points.get(planet.key);
				if (!point) return null;
				return (
					<PlanetButton
						key={planet.key}
						planet={planet}
						point={point}
						order={index}
						recent={point.lastAt !== null && day - point.lastAt < RECENT}
						open={open === planet.key}
						lit={lit === planet.key}
						onOpen={onOpen}
					/>
				);
			})}
			<Caption journey={journey} points={points} />
		</div>
	);
}

function Ray({
	planet,
	order,
	weight,
	recent,
	on,
}: {
	planet: Planet;
	order: number;
	weight: number;
	recent: boolean;
	on: boolean;
}) {
	const shape = useMemo(() => arrow(planet), [planet]);
	return (
		<g
			className="ray"
			data-on={on || undefined}
			data-quiet={planet.quiet || undefined}
			style={
				{
					color: touchpointColor(planet.key),
					"--i": order,
					"--length": shape.length.toFixed(1),
					"--weight": (1.1 + weight * 2.6).toFixed(2),
				} as React.CSSProperties
			}
		>
			<path d={shape.d} className="ray-line" />
			{recent ? <path d={shape.d} className="ray-flow" /> : null}
			<path d={shape.head} className="ray-head" />
		</g>
	);
}

function Core({ journey }: { journey: Journey }) {
	const { student, riskLevel } = journey;
	return (
		<div
			className="constellation-core"
			style={{ left: at(CX, WIDTH), top: at(CY, HEIGHT), width: at(CORE * 2, WIDTH) }}
		>
			<span className="constellation-core-halo" aria-hidden />
			<span className="display constellation-initials">{initials(student.fullName)}</span>
			<span className="constellation-risk">
				<span className={cx("constellation-risk-dot", RISK_BG[riskLevel])} />
				{riskLevel === "low" ? "Steady" : `${riskLevel} risk`}
			</span>
		</div>
	);
}

function PlanetButton({
	planet,
	point,
	order,
	recent,
	open,
	lit,
	onOpen,
}: {
	planet: Planet;
	point: JourneyTouchpoint;
	order: number;
	recent: boolean;
	open: boolean;
	lit: boolean;
	onOpen: (key: TouchpointKey | null) => void;
}) {
	const Icon = TOUCHPOINT_ICON[planet.key];
	return (
		<button
			type="button"
			className="planet"
			data-planet={planet.key}
			data-quiet={planet.quiet || undefined}
			data-above={planet.above || undefined}
			data-recent={recent || undefined}
			data-open={open || undefined}
			data-lit={lit || undefined}
			aria-pressed={open}
			aria-label={`${TOUCHPOINT_LABELS[planet.key]}: ${point.headline}. ${formatCount(point.contacts, "contact")}.`}
			style={
				{
					left: at(planet.x, WIDTH),
					top: at(planet.y, HEIGHT),
					width: at(planet.r * 2, WIDTH),
					color: touchpointColor(planet.key),
					"--i": order,
				} as React.CSSProperties
			}
			onPointerEnter={() => hoveredPlanet.set(planet.key)}
			onPointerLeave={() => hoveredPlanet.set(null)}
			onFocus={() => hoveredPlanet.set(planet.key)}
			onBlur={() => hoveredPlanet.set(null)}
			onClick={() => onOpen(open ? null : planet.key)}
		>
			<span className="planet-body">
				<Icon size="44%" weight={open ? "fill" : "duotone"} />
			</span>
			{point.flag ? (
				<span className={cx("planet-badge planet-flag", RISK_TEXT[point.flag])}>
					<WarningCircle size={13} weight="fill" />
				</span>
			) : null}
			{point.confidential ? (
				<span className="planet-badge planet-lock">
					<LockSimple size={10} weight="bold" />
				</span>
			) : null}
			<span className="planet-label">
				{TOUCHPOINT_SHORT[planet.key]}
				<span className="planet-count numeric">{formatNumber(point.contacts)}</span>
			</span>
		</button>
	);
}

function Caption({ journey, points }: { journey: Journey; points: Map<TouchpointKey, JourneyTouchpoint> }) {
	const hovered = useStore(hoveredPlanet);
	const point = hovered ? points.get(hovered) : undefined;
	const reached = journey.touchpoints.filter((entry) => entry.contacts > 0).length;
	const contacts = journey.touchpoints.reduce((sum, entry) => sum + entry.contacts, 0);

	return (
		<p className="constellation-caption" aria-live="polite">
			{point ? (
				<>
					<span className="font-medium" style={{ color: touchpointColor(point.key) }}>
						{TOUCHPOINT_LABELS[point.key]}
					</span>
					<span className="text-ink-soft">{point.headline}</span>
					{point.lastAt ? <span className="text-faint">{relativeTime(point.lastAt)}</span> : null}
				</>
			) : (
				<>
					<span className="text-ink-soft">
						<span className="numeric font-medium text-ink">{reached}</span> of {journey.touchpoints.length} touchpoints
						this semester
					</span>
					<span className="text-ink-soft">{formatCount(contacts, "contact")}</span>
					<span className="text-faint">Click a touchpoint to open it</span>
				</>
			)}
		</p>
	);
}
