import { Printer } from "@phosphor-icons/react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { MetricCard } from "@/design-system/metrics";
import { Button, Panel, PanelBody, Select } from "@/design-system/ui";
import { formatDate, formatNumber } from "@/lib/format";
import { api, convexQuery } from "@/lib/queries";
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
						<div className="ml-auto">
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
