import { TOUCHPOINT_DESCRIPTIONS, TOUCHPOINT_LABELS, type TouchpointKey } from "@convex/constants";
import type { Tone } from "@convex/feeds";
import { ArrowRight, CaretLeft, CaretRight, LockSimple, X } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";
import { useLayoutEffect, useRef, useState } from "react";
import { cx } from "@/design-system/ui";
import { distinctPhrases, formatCount, formatShortDate, relativeTime } from "@/lib/format";
import { RISK_BG } from "@/lib/risk";
import { TOUCHPOINT_ICON, touchpointColor } from "@/lib/touchpoints";
import type { Journey, JourneyTouchpoint } from "@/students/Constellation";
import { SignalText } from "@/students/SignalText";

const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";

const TONE_TEXT: Record<Tone, string> = {
	good: "text-risk-low",
	warn: "text-risk-medium",
	bad: "text-risk-high",
	neutral: "text-ink",
};

type Morph = { finished: Promise<unknown>; cancel: () => void };

function morph(card: HTMLElement, key: TouchpointKey, direction: "in" | "out"): Morph {
	const planet = document.querySelector(`[data-planet="${key}"] .planet-body`)?.getBoundingClientRect();
	const box = card.getBoundingClientRect();
	const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
	const reverse = direction === "out";
	const body = card.querySelector(".journey-card-body");
	if (!planet || calm || box.width === 0) {
		const fade = card.animate({ opacity: [0, 1] }, { duration: 180, direction: reverse ? "reverse" : "normal", fill: "both" });
		return fade;
	}
	const dx = planet.left + planet.width / 2 - (box.left + box.width / 2);
	const dy = planet.top + planet.height / 2 - (box.top + box.height / 2);
	const seed = {
		transform: `translate(${dx}px, ${dy}px) scale(${planet.width / box.width}, ${planet.height / box.height})`,
		borderRadius: "50%",
		opacity: 0.5,
	};
	const rest = { transform: "none", borderRadius: "22px", opacity: 1 };
	const shell = card.animate(reverse ? [rest, seed] : [seed, rest], {
		duration: reverse ? 380 : 540,
		easing: reverse ? "cubic-bezier(0.5, 0, 0.75, 0)" : EASE,
		fill: "both",
	});
	const content = body?.animate(
		{ opacity: reverse ? [1, 0] : [0, 1], transform: reverse ? ["none", "translateY(6px)"] : ["translateY(10px)", "none"] },
		{ duration: reverse ? 140 : 300, delay: reverse ? 0 : 260, easing: EASE, fill: "both" },
	);
	return {
		finished: Promise.all([shell.finished, content?.finished]),
		cancel: () => {
			shell.cancel();
			content?.cancel();
		},
	};
}

export function useMorph(open: TouchpointKey | null) {
	const ref = useRef<HTMLDivElement>(null);
	const [shown, setShown] = useState(open);
	const last = useRef(open);
	if (open !== null && open !== shown) setShown(open);

	useLayoutEffect(() => {
		const card = ref.current;
		const previous = last.current;
		last.current = open;
		if (!card || previous === open) return;
		if (open !== null && previous === null) {
			const motion = morph(card, open, "in");
			if (!window.matchMedia("(min-width: 1024px)").matches) card.scrollIntoView({ block: "start", behavior: "smooth" });
			return motion.cancel;
		}
		if (open === null && previous !== null) {
			const motion = morph(card, previous, "out");
			motion.finished.then(
				() => setShown(null),
				() => {},
			);
			return motion.cancel;
		}
	}, [open]);

	return { ref, shown };
}

export function TouchpointCard({
	journey,
	point,
	cardRef,
	onStep,
	onClose,
}: {
	journey: Journey;
	point: JourneyTouchpoint;
	cardRef: React.Ref<HTMLDivElement>;
	onStep: (delta: number) => void;
	onClose: () => void;
}) {
	const Icon = TOUCHPOINT_ICON[point.key];
	const facts = distinctPhrases(point.facts);
	return (
		<section
			ref={cardRef}
			className="journey-card"
			style={{ color: touchpointColor(point.key) }}
			aria-label={`${TOUCHPOINT_LABELS[point.key]} for ${journey.student.fullName}`}
		>
			<div className="journey-card-body" key={point.key}>
				<header className="flex items-start gap-3">
					<span className="journey-card-icon">
						<Icon size={20} weight="duotone" />
					</span>
					<div className="min-w-0 flex-1">
						<p className="eyebrow">Touchpoint</p>
						<h2 className="display mt-1 text-[28px] leading-[1.02] text-ink">{TOUCHPOINT_LABELS[point.key]}</h2>
					</div>
					<div className="journey-card-tools">
						<button type="button" aria-label="Previous touchpoint" onClick={() => onStep(-1)}>
							<CaretLeft size={14} weight="bold" />
						</button>
						<button type="button" aria-label="Next touchpoint" onClick={() => onStep(1)}>
							<CaretRight size={14} weight="bold" />
						</button>
						<button type="button" aria-label="Close" onClick={onClose}>
							<X size={14} weight="bold" />
						</button>
					</div>
				</header>

				<p className="mt-4 text-[15px] leading-snug font-medium text-ink">{point.headline}</p>
				<p className="mt-1.5 text-xs text-muted">
					<span className="text-ink-soft">{formatCount(point.contacts, "contact")}</span>
					{point.records > 0 ? ` · ${formatCount(point.records, "record")} kept here` : null}
					{point.lastAt ? ` · last ${relativeTime(point.lastAt).toLowerCase()}` : " · no contact yet"}
				</p>

				{facts.length > 0 ? (
					<div className="mt-3 flex flex-wrap gap-1.5">
						{facts.map((fact) => (
							<span key={fact} className="journey-fact">
								{fact}
							</span>
						))}
					</div>
				) : null}

				{point.confidential ? (
					<p className="journey-card-note">
						<LockSimple size={13} weight="bold" className="mt-px shrink-0" />
						<span>
							This office keeps its notes private. You see that contact happened and when. You do not see what was said.
						</span>
					</p>
				) : null}

				{point.stats.length > 0 ? (
					<dl className="journey-stats">
						{point.stats.map((stat) => (
							<div key={stat.label} className="journey-stat">
								<dt>{stat.label}</dt>
								<dd className={TONE_TEXT[stat.tone]}>{stat.value}</dd>
							</div>
						))}
					</dl>
				) : null}

				<Weeks weekly={point.weekly} week={journey.week} />
				{point.series ? <Series series={point.series} /> : null}
				<Timeline journey={journey} point={point} />

				<p className="mt-5 text-[11.5px] leading-relaxed text-faint">{TOUCHPOINT_DESCRIPTIONS[point.key]}</p>
				<Link to="/touchpoints/$source" params={{ source: point.key }} className="journey-card-link">
					Open the {TOUCHPOINT_LABELS[point.key]} feed
					<ArrowRight size={13} weight="bold" />
				</Link>
			</div>
		</section>
	);
}

function Weeks({ weekly, week }: { weekly: number[]; week: number }) {
	const peak = Math.max(1, ...weekly);
	return (
		<figure className="mt-5">
			<figcaption className="journey-card-label">Contacts by week</figcaption>
			<div className="journey-weeks">
				{weekly.map((count, index) => {
					const number = week - (weekly.length - 1 - index);
					return (
						<div key={number} className="journey-week" data-now={index === weekly.length - 1 || undefined}>
							<span
								className="journey-week-bar"
								style={{ height: `${Math.max(count ? 10 : 3, (count / peak) * 100)}%`, "--i": index } as React.CSSProperties}
								title={`Week ${number}: ${formatCount(count, "contact")}`}
							/>
							<span className="journey-week-label">{number > 0 ? number : ""}</span>
						</div>
					);
				})}
			</div>
		</figure>
	);
}

function Series({ series }: { series: NonNullable<JourneyTouchpoint["series"]> }) {
	const points = series.points;
	const low = Math.min(...points);
	const high = Math.max(...points);
	const span = high - low || 1;
	const x = (index: number) => (points.length === 1 ? 50 : (index / (points.length - 1)) * 100);
	const y = (value: number) => 30 - ((value - low) / span) * 26;
	const line = points.map((value, index) => `${index ? "L" : "M"}${x(index).toFixed(2)} ${y(value).toFixed(2)}`).join("");
	const last = points[points.length - 1];
	return (
		<figure className="mt-5">
			<figcaption className="journey-card-label flex justify-between">
				<span>{series.label}</span>
				<span className="numeric text-ink">
					{Number.isInteger(last) ? last : last.toFixed(2)}
					{series.unit}
				</span>
			</figcaption>
			<svg viewBox="0 0 100 32" preserveAspectRatio="none" className="journey-series" aria-hidden="true">
				<path d={`${line}L100 32L0 32Z`} className="journey-series-area" />
				<path d={line} className="journey-series-line" />
			</svg>
		</figure>
	);
}

function Timeline({ journey, point }: { journey: Journey; point: JourneyTouchpoint }) {
	if (point.events.length === 0) {
		return <p className="mt-5 text-xs text-muted">Nothing has happened here this semester.</p>;
	}
	return (
		<div className="mt-5">
			<p className="journey-card-label">What happened</p>
			<ol className="journey-timeline">
				{point.events.map((event) => (
					<li key={`${event.at}-${event.title}`} className="journey-event">
						<span
							className={cx("journey-event-dot", event.severity ? RISK_BG[event.severity] : "bg-current")}
							data-record={event.origin === "record" || undefined}
						/>
						<div className="min-w-0">
							<p className="flex items-baseline justify-between gap-3">
								<span className="text-[13px] font-medium text-ink">{event.title}</span>
								<span className="numeric shrink-0 text-[11px] text-faint">{formatShortDate(event.at)}</span>
							</p>
							{event.redacted && event.origin === "feed" ? null : (
								<SignalText signal={event} studentName={journey.student.fullName} />
							)}
						</div>
					</li>
				))}
			</ol>
		</div>
	);
}
