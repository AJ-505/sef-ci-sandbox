import { BAND_LABELS, type Band, DIMENSION_LABELS, type DimensionKey } from "@convex/employability";
import { ArrowRight, CalendarBlank, MapPin, WarningCircle } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";
import type { FunctionReturnType } from "convex/server";
import { useId } from "react";
import { arcs, PLOT, trajectory } from "@/careers/charts";
import { Avatar, cx } from "@/design-system/ui";
import { formatCount, formatNumber, formatPercent, formatShortDate } from "@/lib/format";
import { api } from "@/lib/queries";
import { useStaffQuery } from "@/lib/session";
import { officeToday } from "@/lib/time";
import { SceneHeading } from "@/shell/Page";
import { Scene } from "@/shell/scenes";
import { BAND_TONE, IndexHistogram, Radar } from "@/students/Employability";

export type Careers = FunctionReturnType<typeof api.careers.overview>;
type Stage = Careers["siwes"][number]["status"];

const BAND_FILL: Record<Band, string> = {
	ahead: "var(--risk-low)",
	on_track: "var(--accent)",
	nudge: "var(--risk-medium)",
	support: "var(--risk-high)",
};

const WEAKEST: Record<DimensionKey, string> = {
	academic: "Grades hold the cohort back most. Academic support sessions move this fastest.",
	experience: "Few students have worked yet. SIWES and internship placements close this gap.",
	leadership: "Few students hold an executive role in a club or the council.",
	service: "Service hours are behind. Point students to the community service projects.",
	readiness: "CVs and mock interviews lag. Career Services clinics close this gap.",
	network: "Students meet few employers. More employer talks on campus would help.",
};

const STRONGEST: Record<DimensionKey, string> = {
	academic: "Grades are the cohort's strongest signal.",
	experience: "Work experience is the cohort's strongest signal.",
	leadership: "Leadership is the cohort's strongest signal.",
	service: "Service is the cohort's strongest signal.",
	readiness: "Career readiness is the cohort's strongest signal.",
	network: "The employer network is the cohort's strongest signal.",
};

const STAGE_LABELS: Record<Stage, string> = {
	completed: "Completed",
	confirmed: "Placed, not started",
	seeking: "Still looking",
};

const STAGE_FILL: Record<Stage, string> = {
	completed: "var(--accent)",
	confirmed: "var(--tone-sky)",
	seeking: "var(--risk-medium)",
};

const RING = { radius: 52, width: 14 };
const CIRCUMFERENCE = 2 * Math.PI * RING.radius;

export function CareersPage() {
	const { data: careers } = useStaffQuery(api.careers.overview, { day: officeToday() });
	return <CareersBoard careers={careers} />;
}

export function CareersBoard({ careers }: { careers: Careers }) {
	return (
		<>
			<Scene id="careers" title="Careers">
				<CareersHero careers={careers} />
			</Scene>
			<Scene id="years" title="Year by year" className="px-5 pb-10 md:px-8">
				<SceneHeading eyebrow="Year by year" title="Are they where they should be?" />
				<Years careers={careers} />
			</Scene>
			<Scene id="final" title="Final years" className="px-5 pb-10 md:px-8">
				<SceneHeading eyebrow="Final years" title="From a first CV to a job offer" />
				<FinalYears careers={careers} />
			</Scene>
			<Scene id="nudges" title="Needs a nudge" className="px-5 pb-12 md:px-8">
				<SceneHeading
					eyebrow="Needs a nudge"
					title="Furthest behind where they should be"
					action={
						<Link to="/students" search={{}} className="scene-link">
							All students
							<ArrowRight size={13} weight="bold" />
						</Link>
					}
				/>
				<Nudges careers={careers} />
			</Scene>
		</>
	);
}

function CareersHero({ careers }: { careers: Careers }) {
	const ranked = [...careers.dimensions].sort((a, b) => a.score - b.score);
	const weakest = ranked[0];
	const strongest = ranked[ranked.length - 1];
	const onTrack = careers.bands
		.filter((entry) => entry.band === "ahead" || entry.band === "on_track")
		.reduce((sum, entry) => sum + entry.count, 0);

	return (
		<div className="careers-hero">
			<div className="flex min-w-0 flex-col">
				<p className="eyebrow">Careers and employability</p>
				<h1 className="display mt-2 text-[40px] leading-[0.95] text-ink xl:text-[48px]">How ready they are for work</h1>
				<p className="mt-3 max-w-md text-[13px] leading-relaxed text-muted">
					Every student gets a score from 0 to 100, built from six signals: grades, work experience, leadership, service,
					career readiness and the employers they have met.
				</p>

				<div className="careers-score">
					<span className="display numeric careers-average">{careers.average}</span>
					<p className="pb-2 text-[13px] leading-snug text-muted">
						average score
						<br />
						<span className="text-ink-soft">
							{formatPercent(careers.students ? onTrack / careers.students : 0)} on track or ahead
						</span>
					</p>
				</div>

				<BandBar bands={careers.bands} total={careers.students} />

				<figure className="mt-7">
					<figcaption className="careers-label flex justify-between">
						<span>Students by score</span>
						<span>{formatCount(careers.students, "student")}</span>
					</figcaption>
					<IndexHistogram bins={careers.histogram} className="careers-hero-bins" />
					<div className="mt-1.5 flex justify-between text-[10px] text-faint">
						<span>0</span>
						<span>50</span>
						<span>100</span>
					</div>
				</figure>
			</div>

			<section className="careers-shape sheet" aria-label="The cohort by signal">
				<div className="flex items-baseline justify-between gap-3">
					<p className="eyebrow">The cohort by signal</p>
					<p className="text-[11px] text-faint">Average of every student</p>
				</div>
				<Radar axes={careers.dimensions} className="careers-radar" />
				<div className="grid gap-3 sm:grid-cols-2">
					<Callout tone="weak" title={`Weakest: ${weakest.label}`} score={weakest.score} text={WEAKEST[weakest.key]} />
					<Callout tone="strong" title={`Strongest: ${strongest.label}`} score={strongest.score} text={STRONGEST[strongest.key]} />
				</div>
			</section>
		</div>
	);
}

function BandBar({ bands, total }: { bands: Careers["bands"]; total: number }) {
	const whole = Math.max(1, total);
	return (
		<div className="mt-6">
			<div className="careers-bands" role="img" aria-label="Students by band">
				{bands.map((entry) => (
					<span
						key={entry.band}
						className="careers-band"
						style={{ flexGrow: entry.count, background: BAND_FILL[entry.band] }}
						title={`${entry.label}: ${formatCount(entry.count, "student")}`}
					/>
				))}
			</div>
			<dl className="careers-band-legend">
				{bands.map((entry) => (
					<div key={entry.band}>
						<dt>
							<span className="careers-swatch" style={{ background: BAND_FILL[entry.band] }} />
							{entry.label}
						</dt>
						<dd>
							<span className="numeric text-ink">{formatNumber(entry.count)}</span>
							<span className="text-faint"> · {formatPercent(entry.count / whole)}</span>
						</dd>
					</div>
				))}
			</dl>
		</div>
	);
}

function Callout({ tone, title, score, text }: { tone: "weak" | "strong"; title: string; score: number; text: string }) {
	return (
		<div className="careers-callout" data-tone={tone}>
			<p className="flex items-baseline justify-between gap-2">
				<span className="text-[12.5px] font-semibold text-ink">{title}</span>
				<span className="numeric text-[12px] text-ink-soft">{score}</span>
			</p>
			<p className="mt-1 text-[12px] leading-snug text-muted">{text}</p>
		</div>
	);
}

function Years({ careers }: { careers: Careers }) {
	const chart = trajectory(careers.byYear);
	const fade = useId();
	return (
		<div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
			<figure className="sheet p-5">
				<figcaption className="flex flex-wrap items-baseline justify-between gap-3">
					<span className="eyebrow">Average score against where each year should be</span>
					<span className="careers-key">
						<span className="careers-key-line" />
						Average
						<span className="careers-key-line" data-dashed />
						Expected by now
					</span>
				</figcaption>
				<svg viewBox={`0 0 ${PLOT.width} ${PLOT.height}`} className="careers-trajectory" role="img" aria-label="Average and expected score by year">
					{chart.grid.map((line) => (
						<g key={line.value}>
							<line x1={PLOT.left} x2={PLOT.width - PLOT.right} y1={line.y} y2={line.y} className="careers-grid" />
							<text x={PLOT.left - 8} y={line.y + 3.5} textAnchor="end" className="careers-axis">
								{line.value}
							</text>
						</g>
					))}
					<defs>
						<linearGradient id={fade} x1={0} y1={0} x2={0} y2={1}>
							<stop offset={0} className="careers-area-top" />
							<stop offset={1} className="careers-area-bottom" />
						</linearGradient>
					</defs>
					<path d={chart.area} fill={`url(#${fade})`} className="careers-area" />
					<path d={chart.expected} className="careers-expected" />
					<path d={chart.actual} className="careers-actual" pathLength={1} />
					{chart.years.map((year, order) => (
						<g key={year.year} className="careers-year" data-behind={year.ahead ? undefined : ""} style={{ "--i": order } as React.CSSProperties}>
							<line x1={year.x} x2={year.x} y1={year.expected} y2={year.actual} className="careers-stem" />
							<circle cx={year.x} cy={year.expected} r={4} className="careers-expected-dot" />
							<circle cx={year.x} cy={year.actual} r={6} className="careers-actual-dot" />
							<text x={year.x} y={PLOT.height - 8} textAnchor="middle" className="careers-axis">
								Year {year.year}
							</text>
						</g>
					))}
				</svg>
			</figure>

			<div className="flex flex-col gap-3">
				{careers.byYear.map((year) => {
					const gap = year.average - year.expected;
					return (
						<div key={year.year} className="careers-year-row sheet">
							<div className="flex items-baseline justify-between gap-3">
								<p className="text-[13.5px] font-semibold text-ink">
									Year {year.year}
									<span className="ml-2 text-[11.5px] font-normal text-faint">{formatCount(year.students, "student")}</span>
								</p>
								<p className="text-[12px] text-faint">
									<span className="numeric text-[15px] text-ink">{year.average}</span>
									<span className={cx("ml-2", gap >= 0 ? "text-risk-low" : "text-risk-high")}>
										{gap >= 0 ? `${gap} above` : `${-gap} below`}
									</span>{" "}
									the {year.expected} expected
								</p>
							</div>
							<div className="mt-2.5 grid grid-cols-3 gap-3">
								<Meter label="CV ready" value={year.cvReady} />
								<Meter label="Has worked" value={year.experience} />
								<Meter label="Has an offer" value={year.placed} />
							</div>
						</div>
					);
				})}
			</div>

			<section className="sheet p-5 xl:col-span-2" aria-label="By school">
				<p className="eyebrow">By school</p>
				<ul className="mt-3 grid grid-cols-1 gap-x-8 gap-y-3 md:grid-cols-3">
					{careers.bySchool.map((school) => (
						<li key={school.school}>
							<Link to="/students" search={{ school: school.school }} className="careers-school">
								<span className="min-w-0 truncate text-[13px] font-medium text-ink">{school.school}</span>
								<span className="numeric text-[13px] text-ink">{school.average}</span>
							</Link>
							<div className="careers-track mt-1.5">
								<span className="careers-fill" style={{ width: `${school.average}%` }} />
							</div>
							<p className="mt-1 text-[11.5px] text-muted">
								{formatCount(school.students, "student")} · {formatPercent(school.placed)} of final years hold an offer
							</p>
						</li>
					))}
				</ul>
			</section>
		</div>
	);
}

function Meter({ label, value }: { label: string; value: number }) {
	return (
		<div className="min-w-0">
			<p className="flex items-baseline justify-between gap-1 text-[11px] text-muted">
				<span className="truncate">{label}</span>
				<span className="numeric text-ink-soft">{formatPercent(value)}</span>
			</p>
			<div className="careers-track mt-1">
				<span className="careers-fill" style={{ width: `${value * 100}%` }} />
			</div>
		</div>
	);
}

function FinalYears({ careers }: { careers: Careers }) {
	const finals = Math.max(1, careers.finalYears);
	const placements = arcs(
		careers.siwes.map((entry) => ({ key: entry.status, value: entry.count })),
		CIRCUMFERENCE,
		4,
	);
	const completed = careers.siwes.find((entry) => entry.status === "completed")?.count ?? 0;
	const topEmployer = Math.max(1, ...careers.employers.map((employer) => employer.students));

	return (
		<div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,0.9fr)_minmax(0,1fr)]">
			<section className="sheet p-5" aria-label="Milestones">
				<div className="flex items-baseline justify-between gap-3">
					<p className="eyebrow">Milestones</p>
					<p className="text-[11px] text-faint">{formatCount(careers.finalYears, "student")} in year 4 and up</p>
				</div>
				<ol className="mt-4 flex flex-col gap-3.5">
					{careers.milestones.map((milestone, order) => (
						<li key={milestone.stage} className="careers-milestone" style={{ "--i": order } as React.CSSProperties}>
							<span className="careers-milestone-step numeric">{order + 1}</span>
							<div className="min-w-0 flex-1">
								<p className="flex items-baseline justify-between gap-3">
									<span className="text-[13px] font-medium text-ink">{milestone.stage}</span>
									<span className="text-[12px] text-muted">
										<span className="numeric text-ink">{formatNumber(milestone.count)}</span> ·{" "}
										{formatPercent(milestone.count / finals)}
									</span>
								</p>
								<div className="careers-track careers-track-tall mt-1.5">
									<span className="careers-fill" style={{ width: `${(milestone.count / finals) * 100}%` }} />
								</div>
							</div>
						</li>
					))}
				</ol>
				{careers.unreviewed > 0 ? (
					<p className="careers-insight">
						<WarningCircle size={15} weight="duotone" className="shrink-0" />
						<span>
							{formatCount(careers.unreviewed, "final-year student")} applied for jobs with a CV that Career Services has not
							reviewed.
						</span>
					</p>
				) : null}
			</section>

			<section className="sheet flex flex-col p-5" aria-label="SIWES placements">
				<div className="flex items-baseline justify-between gap-3">
					<p className="eyebrow">SIWES placements</p>
					<p className="text-[11px] text-faint">Year 3 and up</p>
				</div>
				<div className="careers-ring-wrap">
					<svg viewBox="-70 -70 140 140" className="careers-ring" role="img" aria-label="SIWES placements by stage">
						<circle r={RING.radius} className="careers-ring-track" strokeWidth={RING.width} />
						{placements.map((arc) => (
							<circle
								key={arc.key}
								r={RING.radius}
								className="careers-ring-part"
								stroke={STAGE_FILL[arc.key]}
								strokeWidth={RING.width}
								strokeDasharray={`${arc.length} ${CIRCUMFERENCE}`}
								strokeDashoffset={-arc.start}
							/>
						))}
					</svg>
					<div className="careers-ring-label">
						<span className="display numeric text-[38px] leading-none text-ink">
							{formatPercent(careers.eligible ? completed / careers.eligible : 0)}
						</span>
						<span className="text-[11px] text-muted">completed</span>
					</div>
				</div>
				<ul className="mt-auto flex flex-col gap-1.5">
					{careers.siwes.map((entry) => (
						<li key={entry.status} className="flex items-center justify-between gap-3 text-[12.5px]">
							<span className="flex items-center gap-2 text-ink-soft">
								<span className="careers-swatch" style={{ background: STAGE_FILL[entry.status] }} />
								{STAGE_LABELS[entry.status]}
							</span>
							<span className="numeric text-ink">{formatNumber(entry.count)}</span>
						</li>
					))}
				</ul>
			</section>

			<section className="sheet p-5 lg:col-span-2 xl:col-span-1" aria-label="Where they work">
				<div className="flex items-baseline justify-between gap-3">
					<p className="eyebrow">Where they work</p>
					<p className="text-[11px] text-faint">SIWES and offers</p>
				</div>
				<ol className="mt-4 flex flex-col gap-2.5">
					{careers.employers.map((employer, order) => (
						<li key={employer.name} className="careers-employer" style={{ "--i": order } as React.CSSProperties}>
							<span className="min-w-0 truncate text-[12.5px] text-ink">{employer.name}</span>
							<span className="careers-employer-bar">
								<span style={{ width: `${(employer.students / topEmployer) * 100}%` }} />
							</span>
							<span className="numeric w-6 text-right text-[12px] text-ink-soft">{employer.students}</span>
						</li>
					))}
				</ol>
			</section>
		</div>
	);
}

function Nudges({ careers }: { careers: Careers }) {
	return (
		<div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
			{careers.nudges.length === 0 ? (
				<p className="sheet p-6 text-[13px] text-muted">Every student in year 3 and up is on track.</p>
			) : (
				<ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
					{careers.nudges.map((student, order) => (
						<li key={student._id} style={{ "--i": order } as React.CSSProperties} className="careers-nudge-item">
							<Link to="/students/$studentId" params={{ studentId: student._id }} className="careers-nudge sheet">
								<div className="flex items-center gap-3">
									<Avatar name={student.fullName} size={34} />
									<div className="min-w-0 flex-1">
										<p className="truncate text-[13.5px] font-medium text-ink">{student.fullName}</p>
										<p className="truncate text-[11.5px] text-muted">
											{student.programme} · Year {student.yearOfStudy}
										</p>
									</div>
									<span className={cx("journey-band", BAND_TONE[student.band])}>{BAND_LABELS[student.band]}</span>
								</div>
								<div className="careers-gap" aria-label={`Score ${student.index}, expected ${student.expected}`}>
									<span className="careers-gap-fill" style={{ width: `${student.index}%` }} />
									<span className="careers-gap-mark" style={{ left: `${student.expected}%` }} />
								</div>
								<p className="flex justify-between text-[11px] text-faint">
									<span>
										Score <span className="numeric text-ink-soft">{student.index}</span>
									</span>
									<span>
										Expected <span className="numeric text-ink-soft">{student.expected}</span>
									</span>
								</p>
								<ul className="careers-steps">
									{student.steps.map((step) => (
										<li key={step.key}>
											<span className="careers-step-tag">{DIMENSION_LABELS[step.key]}</span>
											{step.text}
										</li>
									))}
								</ul>
							</Link>
						</li>
					))}
				</ul>
			)}

			<section className="sheet p-5" aria-label="Coming up">
				<p className="eyebrow">Coming up</p>
				{careers.events.length === 0 ? (
					<p className="mt-3 text-[13px] text-muted">No career events are booked.</p>
				) : (
					<ol className="mt-3 flex flex-col">
						{careers.events.map((event) => (
							<li key={event._id} className="careers-event">
								<div className="careers-event-date">
									<CalendarBlank size={14} weight="duotone" />
									<span className="numeric">{formatShortDate(event.startsAt)}</span>
								</div>
								<div className="min-w-0 flex-1">
									<p className="text-[13px] font-medium text-ink">{event.title}</p>
									<p className="mt-0.5 flex items-center gap-1 truncate text-[11.5px] text-muted">
										<MapPin size={11} weight="bold" className="shrink-0" />
										{event.location} · {event.host}
									</p>
									<div className="careers-track mt-2">
										<span className="careers-fill" style={{ width: `${Math.min(1, event.registered / Math.max(1, event.capacity)) * 100}%` }} />
									</div>
									<p className="mt-1 text-[11px] text-faint">
										{formatNumber(event.registered)} of {formatNumber(event.capacity)} places taken
									</p>
								</div>
							</li>
						))}
					</ol>
				)}
			</section>
		</div>
	);
}
