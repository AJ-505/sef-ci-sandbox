import {
	ACTION_STATUS_LABELS,
	ALERT_STATUS_LABELS,
	RESIDENCE_LABELS,
	RISK_DESCRIPTIONS,
	RISK_LABELS,
	STUDENT_STATUS_LABELS,
	TOUCHPOINT_LABELS,
	TOUCHPOINT_SHORT,
	type TouchpointKey,
	UNIT_LABELS,
} from "@convex/constants";
import { isSerious, mostSevereFirst } from "@convex/severity";
import { ArrowLeft, ArrowRight, NotePencil } from "@phosphor-icons/react";
import { Link, useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { useCallback, useMemo } from "react";
import { cx, EmptyState, RiskBadge } from "@/design-system/ui";
import { formatCount, formatDecimal, formatShortDate, relativeTime } from "@/lib/format";
import { api } from "@/lib/queries";
import { RISK_BG } from "@/lib/risk";
import { useStaffQuery } from "@/lib/session";
import { officeToday } from "@/lib/time";
import { TOUCHPOINT_ICON, touchpointColor } from "@/lib/touchpoints";
import { useCycleKeys } from "@/shell/keys";
import { PageBody, PageHeader, SceneHeading } from "@/shell/Page";
import { goToScene, Scene } from "@/shell/scenes";
import { Constellation, type Journey, type JourneyTouchpoint } from "@/students/Constellation";
import { ORDER } from "@/students/constellation";
import { EmployabilityPanel } from "@/students/Employability";
import { TouchpointCard, useMorph } from "@/students/TouchpointCard";

const DAY = 86_400_000;
const WEEK = 7 * DAY;
const LATELY = 14;

type Open = (key: TouchpointKey | null) => void;

export function StudentJourneyPage() {
	const { studentId } = useParams({ from: "/students/$studentId" });
	const { tp } = useSearch({ from: "/students/$studentId" });
	const navigate = useNavigate({ from: "/students/$studentId" });
	const day = officeToday();
	const { data: journey } = useStaffQuery(api.journey.studentJourney, { studentId, day });
	const onOpen = useCallback<Open>(
		(key) => void navigate({ search: key ? { tp: key } : {}, resetScroll: false, replace: true }),
		[navigate],
	);

	if (!journey) {
		return (
			<>
				<PageHeader title="Student not found" />
				<PageBody>
					<EmptyState title="This record is unavailable" description="It may have been removed." />
				</PageBody>
			</>
		);
	}

	return (
		<>
			<Scene id="journey" title="Journey">
				<JourneyHero journey={journey} day={day} open={tp ?? null} onOpen={onOpen} />
			</Scene>
			<Scene id="semester" title="This semester" className="px-5 pb-10 md:px-8">
				<SceneHeading eyebrow="This semester" title="Every office, week by week" />
				<Semester journey={journey} day={day} onOpen={onOpen} />
			</Scene>
			<Scene id="care" title="Care" className="px-5 pb-12 md:px-8">
				<SceneHeading
					eyebrow="Care"
					title="What we are doing about it"
					action={
						<Link to="/log" search={{ mode: "concern" }} className="scene-link">
							Raise a concern
							<ArrowRight size={13} weight="bold" />
						</Link>
					}
				/>
				<Care journey={journey} />
			</Scene>
		</>
	);
}

export function JourneyHero({ journey, day, open, onOpen }: { journey: Journey; day: number; open: TouchpointKey | null; onOpen: Open }) {
	const order = useMemo(() => {
		const present = new Set(journey.touchpoints.map((point) => point.key));
		return ORDER.flat().filter((key) => present.has(key));
	}, [journey.touchpoints]);
	useCycleKeys(order, open, onOpen);
	const { ref, shown } = useMorph(open);
	const point = shown ? journey.touchpoints.find((entry) => entry.key === shown) : undefined;
	const step = (delta: number) => {
		if (!shown) return;
		const at = order.indexOf(shown);
		onOpen(order[(at + delta + order.length) % order.length]);
	};

	return (
		<div className="journey-hero">
			<div className="journey-side">
				<div className="journey-side-rest" aria-hidden={point ? true : undefined} inert={point ? true : undefined}>
					<Identity journey={journey} />
					<EmployabilityPanel employability={journey.employability} />
				</div>
				{point ? (
					<TouchpointCard
						journey={journey}
						point={point}
						cardRef={ref}
						onStep={step}
						onClose={() => onOpen(null)}
					/>
				) : null}
			</div>
			<div className="journey-stage">
				<Constellation journey={journey} day={day} open={open} onOpen={onOpen} />
			</div>
		</div>
	);
}

function Identity({ journey }: { journey: Journey }) {
	const { student, riskLevel, week } = journey;
	return (
		<header className="journey-identity">
			<Link to="/students" search={{}} className="journey-back">
				<ArrowLeft size={13} weight="bold" />
				Students
			</Link>
			<h1 className="display mt-3 text-[40px] leading-[0.95] text-ink xl:text-[46px]">{student.fullName}</h1>
			<p className="mt-2 text-[13px] leading-relaxed text-muted">
				<span className="numeric text-ink-soft">{student.studentNumber}</span> · {student.programme}
				<br />
				{student.school} · Year {student.yearOfStudy} · week {week} of the semester
			</p>
			<div className="mt-3 flex flex-wrap gap-1.5">
				<RiskBadge level={riskLevel} className="px-2 py-0.5 text-[11px]" />
				<span className="journey-fact">{STUDENT_STATUS_LABELS[student.status]}</span>
				<span className="journey-fact">
					CGPA <span className="numeric">{formatDecimal(student.gpa)}</span>
				</span>
				<span className="journey-fact">{RESIDENCE_LABELS[student.residence]}</span>
				{student.onFinancialAid ? <span className="journey-fact">Financial aid</span> : null}
			</div>
			<Link to="/log" search={{ mode: "log" }} className="journey-log">
				<NotePencil size={14} weight="bold" />
				Log a touchpoint
			</Link>
		</header>
	);
}

function weekOf(at: number, day: number, weeks: number): number {
	return weeks - 1 - Math.floor((day + DAY - at) / WEEK);
}

function Semester({ journey, day, onOpen }: { journey: Journey; day: number; onOpen: Open }) {
	const rows = useMemo(() => {
		const byKey = new Map(journey.touchpoints.map((point) => [point.key, point]));
		return ORDER.flat().flatMap((key) => byKey.get(key) ?? []);
	}, [journey.touchpoints]);
	const lately = useMemo(
		() =>
			journey.touchpoints
				.flatMap((point) => point.events.map((event) => ({ ...event, key: point.key })))
				.sort((a, b) => b.at - a.at)
				.slice(0, LATELY),
		[journey.touchpoints],
	);
	const weeks = rows[0]?.weekly.length ?? 12;
	const peak = Math.max(1, ...rows.flatMap((row) => row.weekly));
	const open = (key: TouchpointKey) => {
		onOpen(key);
		goToScene(0);
	};

	return (
		<div className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_340px]">
			<div className="journey-lanes" role="table" aria-label="Contacts by touchpoint and week">
				<div className="journey-lane journey-lane-head" role="row">
					<span role="columnheader">Touchpoint</span>
					{Array.from({ length: weeks }, (_, index) => {
						const number = journey.week - (weeks - 1 - index);
						return (
							<span key={number} role="columnheader" className="journey-lane-week" data-now={index === weeks - 1 || undefined}>
								{number > 0 ? `W${number}` : ""}
							</span>
						);
					})}
					<span role="columnheader" className="text-right">
						Total
					</span>
				</div>
				{rows.map((row, order) => (
					<Lane key={row.key} row={row} order={order} peak={peak} day={day} onOpen={open} />
				))}
			</div>
			<section aria-label="Lately">
				<p className="journey-card-label">Lately</p>
				<ol className="journey-lately">
					{lately.map((event) => (
						<li key={`${event.key}-${event.at}-${event.title}`}>
							<button type="button" onClick={() => open(event.key)} style={{ color: touchpointColor(event.key) }}>
								<span className={cx("journey-event-dot", event.severity ? RISK_BG[event.severity] : "bg-current")} />
								<span className="min-w-0 flex-1">
									<span className="block truncate text-[13px] font-medium text-ink">{event.title}</span>
									<span className="block text-[11px] text-muted">
										{TOUCHPOINT_SHORT[event.key]} · {relativeTime(event.at)}
									</span>
								</span>
							</button>
						</li>
					))}
				</ol>
			</section>
		</div>
	);
}

function Lane({
	row,
	order,
	peak,
	day,
	onOpen,
}: {
	row: JourneyTouchpoint;
	order: number;
	peak: number;
	day: number;
	onOpen: (key: TouchpointKey) => void;
}) {
	const Icon = TOUCHPOINT_ICON[row.key];
	const flagged = new Set(
		row.events
			.filter((event) => event.severity && isSerious(event.severity))
			.map((event) => weekOf(event.at, day, row.weekly.length)),
	);
	return (
		<button
			type="button"
			role="row"
			className="journey-lane"
			style={{ color: touchpointColor(row.key), "--i": order } as React.CSSProperties}
			onClick={() => onOpen(row.key)}
			aria-label={`${TOUCHPOINT_LABELS[row.key]}: ${formatCount(row.contacts, "contact")}. Open it.`}
		>
			<span role="rowheader" className="journey-lane-name">
				<span className="rank-icon">
					<Icon size={14} weight="duotone" />
				</span>
				<span className="truncate">{TOUCHPOINT_SHORT[row.key]}</span>
			</span>
			{row.weekly.map((count, index) => (
				<span
					key={`${row.key}-${index.toString()}`}
					role="cell"
					className="journey-cell"
					data-empty={count === 0 || undefined}
					data-flag={flagged.has(index) || undefined}
					style={{ "--level": Math.sqrt(count / peak).toFixed(3) } as React.CSSProperties}
					title={formatCount(count, "contact")}
				/>
			))}
			<span role="cell" className="numeric text-right text-[12px] text-ink-soft">
				{row.contacts}
			</span>
		</button>
	);
}

function Care({ journey }: { journey: Journey }) {
	const indicators = [...journey.indicators].sort((a, b) => mostSevereFirst(a.level, b.level));
	return (
		<div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
			<section className="journey-care" aria-label="Warnings on record">
				<p className="journey-card-label">Warnings on record</p>
				{indicators.length === 0 ? (
					<p className="journey-care-empty">Nothing is raising a concern. This student is inside every threshold.</p>
				) : (
					<ul className="flex flex-col gap-3">
						{indicators.map((indicator) => (
							<li key={indicator.type} className="journey-care-item">
								<div className="flex items-center justify-between gap-2">
									<span className="text-[13.5px] font-medium text-ink">{RISK_LABELS[indicator.type]}</span>
									<RiskBadge level={indicator.level} />
								</div>
								<p className="mt-1 text-xs leading-relaxed text-muted">{indicator.rationale || RISK_DESCRIPTIONS[indicator.type]}</p>
								<div className="mt-2.5 flex items-center gap-2">
									<span className="journey-meter">
										<span className={RISK_BG[indicator.level]} style={{ width: `${indicator.score}%` }} />
									</span>
									<span className="numeric text-[11px] text-ink-soft">{indicator.score}</span>
								</div>
							</li>
						))}
					</ul>
				)}
			</section>
			<section className="journey-care" aria-label="Open issues">
				<p className="journey-card-label">Open issues</p>
				{journey.issues.length === 0 ? (
					<p className="journey-care-empty">No open issues.</p>
				) : (
					<ul className="flex flex-col gap-2">
						{journey.issues.map((issue) => (
							<li key={issue._id}>
								<Link to="/issues/$alertId" params={{ alertId: issue._id }} className="journey-care-item journey-care-link">
									<div className="flex items-center justify-between gap-2">
										<span className="text-[13.5px] font-medium text-ink">{RISK_LABELS[issue.type]}</span>
										<RiskBadge level={issue.severity} />
									</div>
									<p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">{issue.summary}</p>
									<p className="mt-1.5 text-[11px] text-faint">
										{ALERT_STATUS_LABELS[issue.status]} · due {formatShortDate(issue.dueAt)}
									</p>
								</Link>
							</li>
						))}
					</ul>
				)}
			</section>
			<section className="journey-care" aria-label="Support actions">
				<p className="journey-card-label">Support actions</p>
				{journey.actions.length === 0 ? (
					<p className="journey-care-empty">No support actions yet. They appear when an issue is raised.</p>
				) : (
					<ul className="flex flex-col gap-2">
						{journey.actions.map((action) => (
							<li key={action._id} className="journey-care-item">
								<div className="flex items-center justify-between gap-2">
									<span className="text-[13.5px] font-medium text-ink">{action.title}</span>
									<span className="journey-fact" data-done={action.status === "completed" || undefined}>
										{ACTION_STATUS_LABELS[action.status]}
									</span>
								</div>
								<p className="mt-1 text-xs text-muted">{UNIT_LABELS[action.unit]}</p>
								{action.outcome ? <p className="mt-1 text-xs text-ink-soft">{action.outcome}</p> : null}
							</li>
						))}
					</ul>
				)}
			</section>
		</div>
	);
}
