import { DownloadSimple, Printer } from "@phosphor-icons/react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { MetricCard } from "@/design-system/metrics";
import { Badge, Button, Panel, PanelBody, Select } from "@/design-system/ui";
import { formatDate, formatNumber, formatPercent } from "@/lib/format";
import { api, convexQuery } from "@/lib/queries";
import { useActor } from "@/lib/session";
import { officeMonthStart } from "@/lib/time";
import { PageBody, PageHeader } from "@/shell/AppShell";

const DAY = 86_400_000;

type Period = "week" | "month" | "last-month" | "quarter";

const PERIODS: Array<{ value: Period; label: string }> = [
	{ value: "week", label: "Last 7 days" },
	{ value: "month", label: "This month so far" },
	{ value: "last-month", label: "Last month" },
	{ value: "quarter", label: "Last 3 months" },
];

function rangeOf(period: Period, now: number) {
	if (period === "week") return { from: now - 7 * DAY, to: now };
	if (period === "quarter") return { from: now - 91 * DAY, to: now };
	const start = officeMonthStart(now);
	if (period === "month") return { from: start, to: now };
	return { from: officeMonthStart(now, 1), to: start - 1 };
}

export function ReportsPage() {
	const [period, setPeriod] = useState<Period>("month");
	const range = useMemo(() => rangeOf(period, Date.now()), [period]);
	const { data } = useQuery({
		...convexQuery(api.reports.periodSummary, range),
		placeholderData: keepPreviousData,
	});
	const { data: coverage } = useQuery({
		...convexQuery(api.reports.coverage, range),
		placeholderData: keepPreviousData,
	});

	return (
		<>
			<PageHeader
				title="Reports"
				description="A plain summary of a period for university management. Pick a period, then print it or save it as a PDF."
			/>
			<PageBody className="flex flex-col gap-5">
				<Panel>
					<PanelBody className="flex flex-wrap items-center gap-3 pt-5">
						<span className="text-sm text-ink-soft">Report on</span>
						<Select
							value={period}
							onChange={(value) => setPeriod(value as Period)}
							ariaLabel="Report period"
							className="h-9 text-sm"
							options={PERIODS}
						/>
						<span className="text-xs text-muted">
							{formatDate(range.from)} to {formatDate(range.to)}
						</span>
						<div className="ml-auto flex items-center gap-2">
							<Button
								variant="outline"
								size="md"
								onClick={() => downloadCoverageCsv(coverage, range)}
								disabled={!coverage}
							>
								<DownloadSimple size={15} />
								Download coverage (CSV)
							</Button>
							<Button
								variant="outline"
								size="md"
								onClick={() => window.print()}
								disabled={!data}
							>
								<Printer size={15} />
								Print or save as PDF
							</Button>
						</div>
					</PanelBody>
				</Panel>

				{data ? (
					<Panel className="print-area">
						<PanelBody className="pt-6">
							<p className="text-xs text-muted">
								Student Affairs, Pan-Atlantic University
							</p>
							<h2 className="mt-1 text-lg font-semibold text-ink">
								Student experience report, {formatDate(range.from)} to{" "}
								{formatDate(range.to)}
							</h2>

							<div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
								<MetricCard
									label="Issues raised"
									value={formatNumber(data.raised)}
								/>
								<MetricCard
									label="Issues solved"
									value={formatNumber(data.solved)}
									tone="accent"
								/>
								<MetricCard
									label="Open today"
									value={formatNumber(data.openNow)}
								/>
								<MetricCard
									label="Need a top decision"
									value={formatNumber(data.withVc)}
									tone={data.withVc > 0 ? "warn" : "default"}
								/>
							</div>

							<p className="mt-5 max-w-3xl text-sm leading-relaxed text-ink-soft">
								We recorded {formatNumber(data.noticed)} things about students
								in this period. Of the issues raised,{" "}
								{formatNumber(data.bySeverity.critical)} were critical,{" "}
								{formatNumber(data.bySeverity.high)} high,{" "}
								{formatNumber(data.bySeverity.medium)} medium and{" "}
								{formatNumber(data.bySeverity.low)} low.
							</p>

							<div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
								<Ranked
									title="What came up most"
									rows={data.topAreas}
									empty="Nothing was recorded in this period."
								/>
								<Ranked
									title="Offices that received the most issues"
									rows={data.topUnits}
									empty="No issues were raised in this period."
								/>
							</div>

							{coverage ? (
								<div className="mt-8">
									<h3 className="text-sm font-semibold text-ink">
										Who we reached, by school and year
									</h3>
									<p className="mt-1 max-w-3xl text-xs text-muted">
										A school with little or no contact is not calm. It is
										unwatched. Read the coverage column first, then the numbers
										beside it.
									</p>
									<div className="mt-3 overflow-x-auto">
										<table className="w-full min-w-[38rem] text-left text-sm">
											<thead>
												<tr className="border-b border-border text-[11px] tracking-wide text-muted uppercase">
													<th className="py-2 pr-3 font-medium">School</th>
													<th className="py-2 pr-3 font-medium">Year</th>
													<th className="py-2 pr-3 text-right font-medium">
														Enrolled
													</th>
													<th className="py-2 pr-3 text-right font-medium">
														Seen
													</th>
													<th className="py-2 pr-3 text-right font-medium">
														Coverage
													</th>
													<th className="py-2 pr-3 text-right font-medium">
														Open concerns
													</th>
													<th className="py-2 text-right font-medium">
														High risk
													</th>
												</tr>
											</thead>
											<tbody>
												{coverage.rows.map((row) => (
													<tr
														key={`${row.school}-${row.year}`}
														className="border-b border-border/60"
													>
														<td className="py-2 pr-3 text-ink-soft">
															{row.school}
														</td>
														<td className="py-2 pr-3 text-muted">
															Year {row.year}
														</td>
														<td className="numeric py-2 pr-3 text-right text-ink-soft">
															{formatNumber(row.enrolled)}
														</td>
														<td className="numeric py-2 pr-3 text-right text-ink-soft">
															{formatNumber(row.reached)}
														</td>
														<td className="numeric py-2 pr-3 text-right">
															<span
																className={
																	share(row) < 0.5
																		? "font-semibold text-risk-critical"
																		: "font-semibold text-ink"
																}
															>
																{formatPercent(share(row))}
															</span>
														</td>
														<td className="numeric py-2 pr-3 text-right text-ink-soft">
															{formatNumber(row.openConcerns)}
														</td>
														<td className="numeric py-2 text-right text-ink-soft">
															{formatNumber(row.highRisk)}
														</td>
													</tr>
												))}
											</tbody>
											<tfoot>
												<tr className="text-ink">
													<td className="py-2 pr-3 font-semibold">
														All schools
													</td>
													<td className="py-2 pr-3" />
													<td className="numeric py-2 pr-3 text-right font-semibold">
														{formatNumber(coverage.totals.enrolled)}
													</td>
													<td className="numeric py-2 pr-3 text-right font-semibold">
														{formatNumber(coverage.totals.reached)}
													</td>
													<td className="numeric py-2 pr-3 text-right font-semibold">
														{formatPercent(
															coverage.totals.enrolled
																? coverage.totals.reached /
																		coverage.totals.enrolled
																: 0,
														)}
													</td>
													<td className="numeric py-2 pr-3 text-right font-semibold">
														{formatNumber(coverage.totals.openConcerns)}
													</td>
													<td className="numeric py-2 text-right font-semibold">
														{formatNumber(coverage.totals.highRisk)}
													</td>
												</tr>
											</tfoot>
										</table>
									</div>
									<p className="mt-2 text-[11px] text-muted">
										Built from {formatNumber(coverage.scanned)} records in this
										period.
									</p>
								</div>
							) : null}

							<AuditTrail />
						</PanelBody>
					</Panel>
				) : (
					<Panel>
						<PanelBody className="flex flex-col gap-2 pt-5">
							{[100, 92, 96, 70, 88, 60].map((width) => (
								<div
									key={width}
									className="h-3 animate-pulse rounded bg-panel-muted"
									style={{ width: `${width}%` }}
								/>
							))}
						</PanelBody>
					</Panel>
				)}
			</PageBody>
		</>
	);
}

function Ranked({
	title,
	rows,
	empty,
}: {
	title: string;
	rows: Array<{ name: string; count: number }>;
	empty: string;
}) {
	return (
		<div>
			<h3 className="text-sm font-semibold text-ink">{title}</h3>
			{rows.length === 0 ? (
				<p className="mt-2 text-sm text-muted">{empty}</p>
			) : (
				<ul className="mt-2 flex flex-col gap-1.5">
					{rows.map((row) => (
						<li
							key={row.name}
							className="flex items-baseline justify-between gap-3 text-sm"
						>
							<span className="text-ink-soft">{row.name}</span>
							<span className="numeric font-semibold text-ink">
								{row.count}
							</span>
						</li>
					))}
				</ul>
			)}
		</div>
	);
}

function share(row: { enrolled: number; reached: number }) {
	return row.enrolled ? row.reached / row.enrolled : 0;
}

const ACTION_WORDS: Record<string, string> = {
	reveal_restricted: "Read a restricted record",
	raise_concern: "Raised a concern",
	sign_in: "Signed in",
	import: "Imported a file",
};

function AuditTrail() {
	const { actor, token } = useActor();
	const [onlyReveals, setOnlyReveals] = useState(false);
	const { data: entries } = useQuery(
		convexQuery(
			api.audit.trail,
			onlyReveals ? { token, action: "reveal_restricted" } : { token },
		),
	);

	if (actor.layer !== "director") return null;

	return (
		<div className="mt-8">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<h3 className="text-sm font-semibold text-ink">Who read what</h3>
				<Button
					variant={onlyReveals ? "primary" : "outline"}
					size="sm"
					onClick={() => setOnlyReveals((value) => !value)}
				>
					{onlyReveals
						? "Showing restricted reads"
						: "Show only restricted reads"}
				</Button>
			</div>
			<p className="mt-1 max-w-3xl text-xs text-muted">
				Every restricted note that was opened, by whom, and the reason given.
				Only this office sees this list.
			</p>
			{!entries || entries.length === 0 ? (
				<p className="mt-3 text-sm text-muted">Nothing on the trail yet.</p>
			) : (
				<ul className="mt-3 divide-y divide-border">
					{entries.map((entry) => (
						<li key={entry._id} className="flex flex-wrap gap-x-3 py-2">
							<span className="w-32 shrink-0 text-[11px] text-faint">
								{formatDate(entry.at)}
							</span>
							<Badge tone="outline">
								{ACTION_WORDS[entry.action] ?? entry.action}
							</Badge>
							<span className="min-w-0 flex-1 text-xs text-ink-soft">
								{entry.detail}
							</span>
						</li>
					))}
				</ul>
			)}
		</div>
	);
}

type Coverage = {
	rows: Array<{
		school: string;
		year: number;
		enrolled: number;
		reached: number;
		openConcerns: number;
		highRisk: number;
	}>;
	totals: {
		enrolled: number;
		reached: number;
		openConcerns: number;
		highRisk: number;
	};
	scanned: number;
};

function csvCell(value: string | number) {
	const text = String(value);
	return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function downloadCoverageCsv(
	coverage: Coverage | undefined,
	range: { from: number; to: number },
) {
	if (!coverage) return;
	const lines = [
		[
			"School",
			"Year",
			"Enrolled",
			"Seen",
			"Coverage",
			"Open concerns",
			"High risk",
		].join(","),
		...coverage.rows.map((row) =>
			[
				csvCell(row.school),
				row.year,
				row.enrolled,
				row.reached,
				`${(share(row) * 100).toFixed(1)}%`,
				row.openConcerns,
				row.highRisk,
			].join(","),
		),
		[
			csvCell("All schools"),
			"",
			coverage.totals.enrolled,
			coverage.totals.reached,
			`${(
				(coverage.totals.enrolled
					? coverage.totals.reached / coverage.totals.enrolled
					: 0) * 100
			).toFixed(1)}%`,
			coverage.totals.openConcerns,
			coverage.totals.highRisk,
		].join(","),
	];
	const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
	const url = URL.createObjectURL(blob);
	const anchor = document.createElement("a");
	anchor.href = url;
	anchor.download = `coverage-${new Date(range.from).toISOString().slice(0, 10)}-to-${new Date(range.to).toISOString().slice(0, 10)}.csv`;
	document.body.appendChild(anchor);
	anchor.click();
	document.body.removeChild(anchor);
	URL.revokeObjectURL(url);
}
