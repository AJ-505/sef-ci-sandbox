import { BAND_LABELS, type Band, type DimensionKey } from "@convex/employability";
import { cx } from "@/design-system/ui";
import { formatCount } from "@/lib/format";
import type { Journey } from "@/students/Constellation";

const RADIUS = 84;
const RINGS = [25, 50, 75, 100];

const AXIS_LABELS: Record<DimensionKey, string> = {
	academic: "Academics",
	experience: "Experience",
	leadership: "Leadership",
	service: "Service",
	readiness: "Readiness",
	network: "Network",
};

export const BAND_TONE: Record<Band, string> = {
	ahead: "text-risk-low bg-risk-low-soft",
	on_track: "text-accent bg-accent-soft",
	nudge: "text-risk-medium bg-risk-medium-soft",
	support: "text-risk-high bg-risk-high-soft",
};

type Axis = { key: DimensionKey; score: number };

function corner(index: number, count: number, value: number): [number, number] {
	const angle = (index / count) * Math.PI * 2 - Math.PI / 2;
	const length = (value / 100) * RADIUS;
	return [Math.cos(angle) * length, Math.sin(angle) * length];
}

function polygon(values: number[]): string {
	return values.map((value, index) => corner(index, values.length, value).map((part) => part.toFixed(1)).join(",")).join(" ");
}

function anchor(x: number): "start" | "middle" | "end" {
	if (Math.abs(x) < 4) return "middle";
	return x > 0 ? "start" : "end";
}

export function Radar({
	axes,
	reference,
	compare,
	className,
}: {
	axes: Axis[];
	reference?: number;
	compare?: number[];
	className?: string;
}) {
	const count = axes.length;
	return (
		<svg viewBox="-172 -116 344 236" className={cx("radar", className)} role="img" aria-label="Employability by dimension">
			{RINGS.map((ring) => (
				<polygon key={ring} points={polygon(axes.map(() => ring))} className="radar-ring" />
			))}
			{axes.map((axis, index) => {
				const [x, y] = corner(index, count, 100);
				return <line key={axis.key} x1={0} y1={0} x2={x} y2={y} className="radar-spoke" />;
			})}
			{reference !== undefined ? (
				<polygon points={polygon(axes.map(() => reference))} className="radar-reference" />
			) : null}
			{compare ? <polygon points={polygon(compare)} className="radar-compare" /> : null}
			<g className="radar-shape">
				<polygon points={polygon(axes.map((axis) => axis.score))} className="radar-area" />
				{axes.map((axis, index) => {
					const [x, y] = corner(index, count, axis.score);
					return <circle key={axis.key} cx={x} cy={y} r={3.2} className="radar-dot" />;
				})}
			</g>
			{axes.map((axis, index) => {
				const [x, y] = corner(index, count, 100);
				const [lx, ly] = [x * 1.13, y * 1.13 + (y > 4 ? 10 : y < -4 ? -4 : 4)];
				return (
					<text key={axis.key} x={lx} y={ly} textAnchor={anchor(x)} className="radar-label">
						{AXIS_LABELS[axis.key]}
						<tspan className="radar-score" dx={5}>
							{Math.round(axis.score)}
						</tspan>
					</text>
				);
			})}
		</svg>
	);
}

export function IndexHistogram({ bins, className }: { bins: number[]; className?: string }) {
	const tallest = Math.max(1, ...bins);
	const width = 100 / bins.length;
	const bars = bins.map((count, position) => ({ from: Math.round(position * width), count, position }));
	return (
		<div className={cx("careers-bins", className)} role="img" aria-label="Students by employability score">
			{bars.map((bar) => (
				<span
					key={bar.from}
					className="careers-bin"
					style={{
						height: `${(bar.count / tallest) * 100}%`,
						opacity: 0.35 + (bar.position / bins.length) * 0.65,
						animationDelay: `${bar.position * 40}ms`,
					}}
					title={`${bar.from} to ${Math.round(bar.from + width) - 1}: ${formatCount(bar.count, "student")}`}
				/>
			))}
		</div>
	);
}

export function EmployabilityPanel({ employability }: { employability: Journey["employability"] }) {
	const { index, expected, band, dimensions, nextSteps } = employability;
	const gap = index - expected;
	return (
		<section className="journey-employ" aria-label="Employability">
			<div className="flex items-center justify-between gap-3">
				<p className="eyebrow">Employability</p>
				<span className={cx("journey-band", BAND_TONE[band])}>{BAND_LABELS[band]}</span>
			</div>
			<div className="mt-2 flex items-end gap-3">
				<span className="display numeric text-[58px] leading-[0.85] text-ink">{index}</span>
				<p className="pb-1 text-xs leading-snug text-muted">
					out of 100
					<br />
					<span className={gap >= 0 ? "text-risk-low" : "text-risk-high"}>
						{gap >= 0 ? `${gap} above` : `${-gap} below`}
					</span>{" "}
					the {expected} expected now
				</p>
			</div>
			<Radar axes={dimensions} reference={expected} className="mt-1" />
			<p className="journey-card-label mt-2">Next steps</p>
			<ol className="journey-steps">
				{nextSteps.map((step, position) => (
					<li key={step.key}>
						<span className="numeric">{position + 1}</span>
						{step.text}
					</li>
				))}
			</ol>
		</section>
	);
}
