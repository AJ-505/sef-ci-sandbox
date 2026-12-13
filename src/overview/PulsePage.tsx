import { TOUCHPOINT_LABELS, TOUCHPOINT_SHORT, type TouchpointKey } from "@convex/constants";
import { isSerious, mostSevereFirst } from "@convex/severity";
import { ArrowRight } from "@phosphor-icons/react";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { memo, useCallback, useMemo } from "react";
import { Avatar, cx, RiskBadge } from "@/design-system/ui";
import { formatNumber } from "@/lib/format";
import { api } from "@/lib/queries";
import { firstName, useActor, useStaffQuery } from "@/lib/session";
import { OFFICE_ZONE, officeToday } from "@/lib/time";
import { TOUCHPOINT_ICON, TOUCHPOINT_TONE } from "@/lib/touchpoints";
import { Desk, RaisedLately } from "@/overview/Desk";
import { hoveredTouchpoint, Orbit, OrbitLegend, type Pulse, type PulseTouchpoint } from "@/overview/Orbit";
import { useCycleKeys } from "@/shell/keys";
import { SceneHeading } from "@/shell/Page";
import { Scene } from "@/shell/scenes";
import { useStore } from "@/shell/store";
import { IndexHistogram } from "@/students/Employability";

const WATCH_SIZE = 12;
const BINS = 10;

const DATE_LINE = new Intl.DateTimeFormat("en-GB", {
	weekday: "long",
	day: "numeric",
	month: "long",
	timeZone: OFFICE_ZONE,
});
const HOUR = new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: OFFICE_ZONE });

function tone(key: TouchpointKey): string {
	return `var(--tone-${TOUCHPOINT_TONE[key]})`;
}

function greeting(): string {
	const hour = Number(HOUR.format(Date.now()));
	if (hour < 12) return "Good morning";
	if (hour < 17) return "Good afternoon";
	return "Good evening";
}

export function PulsePage() {
	const { data: pulse } = useStaffQuery(api.pulse.pulse, { day: officeToday() });
	const { actor } = useActor();
	const { tp } = useSearch({ from: "/" });
	const navigate = useNavigate({ from: "/" });
	const setFocus = useCallback(
		(key: TouchpointKey | null) => {
			void navigate({ search: key ? { tp: key } : {}, resetScroll: false });
		},
		[navigate],
	);

	return (
		<>
			<Scene id="pulse" title="Pulse">
				<PulseHero pulse={pulse} name={firstName(actor.fullName)} focus={tp ?? null} onFocus={setFocus} />
			</Scene>
			<Scenes pulse={pulse} />
		</>
	);
}

export function PulseHero({
	pulse,
	name,
	focus,
	onFocus,
}: {
	pulse: Pulse;
	name: string;
	focus: TouchpointKey | null;
	onFocus: (key: TouchpointKey | null) => void;
}) {
	const ranked = useMemo(() => [...pulse.touchpoints].sort((a, b) => b.contacts - a.contacts), [pulse]);
	const order = useMemo(() => pulse.touchpoints.map((point) => point.key), [pulse]);
	useCycleKeys(order, focus, onFocus);

	return (
		<div className="pulse-hero">
			<div className="flex min-w-0 flex-col">
				<Greeting pulse={pulse} name={name} />
				<Ranking ranked={ranked} focus={focus} onFocus={onFocus} />
			</div>
			<div className="orbit-stage">
				<Orbit pulse={pulse} focus={focus} onFocus={onFocus} />
				<OrbitLegend zoomed={focus !== null} />
			</div>
		</div>
	);
}

const Scenes = memo(function Scenes({ pulse }: { pulse: Pulse }) {
	return (
		<>
			<Scene id="desk" title="Your desk" className="px-5 pb-10 md:px-8">
				<SceneHeading eyebrow="Your desk" title="What is waiting on you" />
				<Desk />
			</Scene>
			<Scene id="careers" title="Careers" className="px-5 pb-10 md:px-8">
				<SceneHeading
					eyebrow="Careers"
					title="How ready they are for work"
					action={
						<Link to="/careers" className="scene-link">
							Open careers
							<ArrowRight size={13} weight="bold" />
						</Link>
					}
				/>
				<CareersPulse pulse={pulse} />
			</Scene>
			<Scene id="watch" title="Students to watch" className="px-5 pb-10 md:px-8">
				<SceneHeading
					eyebrow="Students to watch"
					title="Who needs a person today"
					action={
						<Link to="/students" search={{}} className="scene-link">
							All students
							<ArrowRight size={13} weight="bold" />
						</Link>
					}
				/>
				<Watchlist pulse={pulse} />
			</Scene>
			<Scene id="raised" title="Raised lately" className="px-5 pb-10 md:px-8">
				<SceneHeading eyebrow="Raised lately" title="What students told us" />
				<RaisedLately />
			</Scene>
		</>
	);
});

function Greeting({ pulse, name }: { pulse: Pulse; name: string }) {
	const risers = [...pulse.touchpoints]
		.filter((point) => point.change !== null && point.contacts > 0)
		.sort((a, b) => (b.change ?? 0) - (a.change ?? 0));
	const up = risers[0];
	const down = risers[risers.length - 1];
	const watch = pulse.students.filter((student) => isSerious(student.risk)).length;

	return (
		<header className="pt-1 pb-5 [animation:rise_520ms_var(--ease-out-expo)_both]">
			<p className="eyebrow">
				{DATE_LINE.format(Date.now())} · Week {pulse.week}
			</p>
			<h1 className="display mt-2 text-[40px] leading-[0.95] text-ink md:text-[52px]">
				{greeting()}, <span className="text-accent italic">{name}</span>.
			</h1>
			<p className="mt-3 max-w-md text-[13.5px] leading-relaxed text-muted">
				{up && (up.change ?? 0) > 0 ? (
					<>
						<Mark point={up} /> is up {up.change}% on last month.{" "}
					</>
				) : null}
				{down && down !== up && (down.change ?? 0) < 0 ? (
					<>
						<Mark point={down} /> is down {-(down.change ?? 0)}%.{" "}
					</>
				) : null}
				<span className="text-ink">{formatNumber(watch)} students</span> are at high or critical risk.
			</p>
		</header>
	);
}

function Mark({ point }: { point: PulseTouchpoint }) {
	return (
		<span className="font-medium" style={{ color: tone(point.key) }}>
			{TOUCHPOINT_SHORT[point.key]}
		</span>
	);
}

function Ranking({
	ranked,
	focus,
	onFocus,
}: {
	ranked: PulseTouchpoint[];
	focus: TouchpointKey | null;
	onFocus: (key: TouchpointKey | null) => void;
}) {
	const hovered = useStore(hoveredTouchpoint);
	const top = Math.max(1, ranked[0]?.contacts ?? 1);

	return (
		<section aria-label="Most used touchpoints" className="ranking">
			<div className="mb-1.5 flex items-baseline justify-between px-2">
				<h2 className="eyebrow">Most used touchpoints</h2>
				<span className="text-[10.5px] text-faint">12 weeks</span>
			</div>
			<ol className="flex flex-col">
				{ranked.map((point, index) => {
					const Icon = TOUCHPOINT_ICON[point.key];
					return (
						<li key={point.key}>
							<button
								type="button"
								className="rank-row"
								style={{ color: tone(point.key), "--share": `${(point.contacts / top) * 100}%` } as React.CSSProperties}
								data-hover={hovered === point.key || undefined}
								data-active={focus === point.key || undefined}
								aria-pressed={focus === point.key}
								onPointerEnter={() => hoveredTouchpoint.set(point.key)}
								onPointerLeave={() => hoveredTouchpoint.set(null)}
								onFocus={() => hoveredTouchpoint.set(point.key)}
								onBlur={() => hoveredTouchpoint.set(null)}
								onClick={() => onFocus(focus === point.key ? null : point.key)}
								title={TOUCHPOINT_LABELS[point.key]}
							>
								<span className="rank-number">{String(index + 1).padStart(2, "0")}</span>
								<span className="rank-icon">
									<Icon size={15} weight="duotone" />
								</span>
								<span className="rank-name">{TOUCHPOINT_SHORT[point.key]}</span>
								<Spark weekly={point.weekly} />
								<span className="rank-count">{formatNumber(point.contacts)}</span>
							</button>
						</li>
					);
				})}
			</ol>
		</section>
	);
}

function Spark({ weekly }: { weekly: number[] }) {
	const peak = Math.max(1, ...weekly);
	const width = 4;
	const gap = 2;
	const bars = weekly.map((value, index) => ({
		x: index * (width + gap),
		height: Math.max(1.5, (value / peak) * 18),
		opacity: 0.35 + (index / weekly.length) * 0.65,
	}));
	return (
		<svg
			className="rank-spark"
			viewBox={`0 0 ${weekly.length * (width + gap) - gap} 18`}
			aria-hidden="true"
			preserveAspectRatio="none"
		>
			{bars.map((bar) => (
				<rect key={bar.x} x={bar.x} y={18 - bar.height} width={width} height={bar.height} rx={1} opacity={bar.opacity} />
			))}
		</svg>
	);
}

export function CareersPulse({ pulse }: { pulse: Pulse }) {
	const bins = new Array<number>(BINS).fill(0);
	for (const student of pulse.students) {
		bins[Math.min(BINS - 1, Math.floor(student.employability / (100 / BINS)))] += 1;
	}
	const { average, onTrack, finalYears, finalYearsPlaced } = pulse.employability;
	const placed = finalYears ? finalYearsPlaced / finalYears : 0;
	const total = Math.max(1, pulse.students.length);

	return (
		<div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.6fr_1fr_1fr]">
			<div className="sheet p-5">
				<div className="flex items-baseline justify-between">
					<p className="eyebrow">Employability index</p>
					<p className="text-[11px] text-muted">Every student, 0 to 100</p>
				</div>
				<div className="mt-3 flex items-end gap-6">
					<p className="display text-[64px] leading-none text-ink">{average}</p>
					<div className="min-w-0 flex-1">
						<IndexHistogram bins={bins} />
						<div className="mt-1.5 flex justify-between text-[10px] text-faint">
							<span>0</span>
							<span>50</span>
							<span>100</span>
						</div>
					</div>
				</div>
			</div>
			<Gauge
				label="On track or ahead"
				value={onTrack / total}
				caption={`${formatNumber(onTrack)} of ${formatNumber(pulse.students.length)} students`}
			/>
			<Gauge
				label="Final years with an offer"
				value={placed}
				caption={`${formatNumber(finalYearsPlaced)} of ${formatNumber(finalYears)} in year 4 and up`}
			/>
		</div>
	);
}

function Gauge({ label, value, caption }: { label: string; value: number; caption: string }) {
	const radius = 42;
	const length = Math.PI * radius;
	return (
		<div className="sheet flex flex-col p-5">
			<p className="eyebrow">{label}</p>
			<div className="relative mt-3 flex flex-1 items-end justify-center">
				<svg viewBox="0 0 100 56" className="w-full max-w-[220px]" aria-hidden="true">
					<path d="M8 50a42 42 0 0 1 84 0" className="gauge-track" />
					<path
						d="M8 50a42 42 0 0 1 84 0"
						className="gauge-fill"
						strokeDasharray={`${length * value} ${length}`}
					/>
				</svg>
				<p className="display absolute bottom-0 text-[40px] leading-none text-ink">
					{Math.round(value * 100)}
					<span className="text-[22px] text-muted">%</span>
				</p>
			</div>
			<p className="mt-3 text-center text-[12px] text-muted">{caption}</p>
		</div>
	);
}

export function Watchlist({ pulse }: { pulse: Pulse }) {
	const watch = pulse.students
		.filter((student) => isSerious(student.risk))
		.sort((a, b) => mostSevereFirst(a.risk, b.risk) || a.employability - b.employability)
		.slice(0, WATCH_SIZE);

	if (watch.length === 0) {
		return <p className="sheet p-6 text-[13px] text-muted">Nobody is at high risk right now.</p>;
	}

	return (
		<ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
			{watch.map((student, index) => (
				<li key={student._id} style={{ animationDelay: `${index * 30}ms` }} className="[animation:rise_420ms_var(--ease-out-expo)_both]">
					<Link
						to="/students/$studentId"
						params={{ studentId: student._id }}
						className={cx("watch-card sheet", student.risk === "critical" && "watch-critical")}
					>
						<Avatar name={student.fullName} size={36} />
						<div className="min-w-0 flex-1">
							<p className="truncate text-[13.5px] font-medium text-ink">{student.fullName}</p>
							<p className="truncate text-[11.5px] text-muted">
								{student.school} · Year {student.yearOfStudy}
							</p>
						</div>
						<div className="flex flex-col items-end gap-1">
							<RiskBadge level={student.risk} />
							<span className="text-[10.5px] text-faint">Ready {student.employability}</span>
						</div>
					</Link>
				</li>
			))}
		</ul>
	);
}
