import { SEVERITIES } from "@convex/constants";
import { ArrowRight } from "@phosphor-icons/react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
	DomainLegend,
	RiskDistributionChart,
	RiskMixDonut,
	SignalTrendChart,
	SupportPipelineChart,
} from "@/design-system/charts";
import { MetricCard } from "@/design-system/metrics";
import {
	Avatar,
	Button,
	cx,
	EmptyState,
	Panel,
	PanelBody,
	PanelHeader,
	RiskBadge,
} from "@/design-system/ui";
import {
	formatCompact,
	formatDate,
	formatDecimal,
	formatPercent,
} from "@/lib/format";
import { api, convexQuery } from "@/lib/queries";
import { PageBody, PageHeader } from "@/shell/AppShell";

export function OverviewPage() {
	const { data: overview } = useSuspenseQuery(
		convexQuery(api.analytics.overview, {}),
	);
	const { data: trend } = useSuspenseQuery(
		convexQuery(api.analytics.signalTrend, { months: 12 }),
	);
	const { data: riskMix } = useSuspenseQuery(
		convexQuery(api.analytics.riskDistribution, {}),
	);
	const { data: pipeline } = useSuspenseQuery(
		convexQuery(api.analytics.supportPipeline, {}),
	);
	const { data: topRisk } = useSuspenseQuery(
		convexQuery(api.analytics.topRiskStudents, { limit: 8 }),
	);
	const { data: alerts } = useSuspenseQuery(
		convexQuery(api.analytics.alertFeed, { limit: 8 }),
	);

	const riskCounts = {
		low: riskMix.reduce((sum, row) => sum + row.low, 0),
		medium: riskMix.reduce((sum, row) => sum + row.medium, 0),
		high: riskMix.reduce((sum, row) => sum + row.high, 0),
		critical: riskMix.reduce((sum, row) => sum + row.critical, 0),
	};

	const openAlerts = alerts.filter((alert) => alert.status !== "resolved");
	const pipelineRows = pipeline
		.filter((row) => row.total > 0)
		.map((row) => ({ ...row, label: row.unit.replace("_", " ") }));

	return (
		<>
			<PageHeader
				title="Executive overview"
				description="Live institutional insight across engagement, wellbeing, academic support and outcomes."
				actions={
					<>
						<Button variant="outline" size="md">
							Export brief
						</Button>
						<Link to="/alerts">
							<Button variant="primary" size="md">
								Review alerts
								<ArrowRight size={15} weight="bold" />
							</Button>
						</Link>
					</>
				}
			/>

			<PageBody className="flex flex-col gap-5">
				<div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
					<MetricCard
						label="Students tracked"
						value={formatCompact(overview.totalStudents)}
						caption="Single digital record"
					/>
					<MetricCard
						label="At risk"
						value={formatCompact(overview.atRiskStudents)}
						tone="danger"
						caption={`${overview.criticalStudents} critical`}
					/>
					<MetricCard
						label="Open alerts"
						value={formatCompact(overview.openAlerts)}
						tone="warn"
						caption={`${overview.criticalAlerts} critical`}
					/>
					<MetricCard
						label="Wellbeing index"
						value={String(overview.wellbeingIndex)}
						unit="/ 100"
						caption="Cohort pulse baseline"
					/>
					<MetricCard
						label="Average GPA"
						value={formatDecimal(overview.averageGpa)}
						unit="/ 5.00"
						caption="Weighted across cohorts"
					/>
					<MetricCard
						label="Interventions closed"
						value={formatPercent(overview.resolutionRate)}
						caption={`${overview.completedActions} of ${overview.totalActions} resolved`}
					/>
				</div>

				<div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
					<Panel className="xl:col-span-2">
						<PanelHeader
							title="Experience signals captured"
							description={`${formatCompact(overview.signalsLast30Days)} signals in the last 30 days, grouped by domain`}
						/>
						<PanelBody>
							<SignalTrendChart data={trend} />
							<div className="mt-3 border-t border-border pt-3">
								<DomainLegend />
							</div>
						</PanelBody>
					</Panel>

					<Panel>
						<PanelHeader
							title="Risk mix"
							description="Students by highest active indicator"
						/>
						<PanelBody>
							<RiskMixDonut counts={riskCounts} />
							<div className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-3">
								{SEVERITIES.map((level) => (
									<div key={level} className="flex items-center gap-2 text-xs">
										<span
											className="size-2 rounded-full"
											style={{ background: `var(--risk-${level})` }}
										/>
										<span className="capitalize text-muted">{level}</span>
										<span className="numeric ml-auto font-medium text-ink">
											{riskCounts[level]}
										</span>
									</div>
								))}
							</div>
						</PanelBody>
					</Panel>
				</div>

				<div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
					<Panel>
						<PanelHeader
							title="Risk indicators by type"
							description="Active indicators, stacked by severity"
						/>
						<PanelBody>
							<RiskDistributionChart data={riskMix} />
						</PanelBody>
					</Panel>

					<Panel>
						<PanelHeader
							title="Support pipeline"
							description="Interventions by unit and status"
						/>
						<PanelBody>
							{pipelineRows.length ? (
								<SupportPipelineChart data={pipelineRows} />
							) : (
								<EmptyState title="No support actions yet" />
							)}
						</PanelBody>
					</Panel>
				</div>

				<Panel>
					<PanelHeader
						title="Hub operations"
						description="Live workload across the student affairs hubs"
					/>
					<PanelBody className="pt-1">
						<ul className="divide-y divide-border">
							<HubRow
								to="/residence"
								label="Open housing issues"
								detail={`${overview.criticalHousingIssues} critical`}
								value={overview.openHousingIssues}
								tone="danger"
							/>
							<HubRow
								to="/mentorship"
								label="Mentor requests waiting"
								detail="Awaiting matching"
								value={overview.pendingMentorRequests}
								tone="warn"
							/>
							<HubRow
								to="/student-life"
								label="Elections in progress"
								detail="Council cycle"
								value={overview.liveElections}
							/>
							<HubRow
								to="/student-life"
								label="Upcoming events"
								detail="Campus calendar"
								value={overview.upcomingEvents}
							/>
						</ul>
					</PanelBody>
				</Panel>

				<div className="grid grid-cols-1 gap-5 xl:grid-cols-5">
					<Panel className="xl:col-span-3">
						<PanelHeader
							title="Needs attention now"
							description="Open alerts assigned to support units"
							action={
								<Link
									to="/alerts"
									className="text-xs font-medium text-accent hover:underline"
								>
									View all
								</Link>
							}
						/>
						<PanelBody className="pt-1">
							<ul className="divide-y divide-border">
								{openAlerts.slice(0, 6).map((alert) => (
									<li key={alert._id}>
										<Link
											to="/students/$studentId"
											params={{ studentId: alert.studentId }}
											className="flex items-center gap-3 py-2.5 transition-colors hover:bg-panel-muted"
										>
											<Avatar name={alert.studentName} size={32} />
											<div className="min-w-0 flex-1">
												<p className="truncate text-sm font-medium text-ink">
													{alert.studentName}
												</p>
												<p className="truncate text-xs text-muted">
													{alert.summary}
												</p>
											</div>
											<span className="hidden text-xs text-muted sm:block">
												{formatDate(alert.createdAt)}
											</span>
											<RiskBadge level={alert.severity} />
										</Link>
									</li>
								))}
							</ul>
							{openAlerts.length === 0 ? (
								<EmptyState
									title="No open alerts"
									description="Every active indicator is being handled."
								/>
							) : null}
						</PanelBody>
					</Panel>

					<Panel className="xl:col-span-2">
						<PanelHeader
							title="Highest risk students"
							description="Ranked by indicator score"
							action={
								<Link
									to="/students"
									search={{}}
									className="text-xs font-medium text-accent hover:underline"
								>
									Directory
								</Link>
							}
						/>
						<PanelBody className="pt-1">
							<ul className="divide-y divide-border">
								{topRisk.slice(0, 6).map((student) => (
									<li key={student._id}>
										<Link
											to="/students/$studentId"
											params={{ studentId: student._id }}
											className="flex items-center gap-3 py-2.5 transition-colors hover:bg-panel-muted"
										>
											<div className="min-w-0 flex-1">
												<p className="truncate text-sm font-medium text-ink">
													{student.fullName}
												</p>
												<p className="truncate text-xs text-muted">
													{student.school} · {student.indicatorCount} indicators
												</p>
											</div>
											<span
												className={cx(
													"numeric text-sm font-semibold",
													`text-risk-${student.riskLevel}`,
												)}
											>
												{student.riskScore}
											</span>
										</Link>
									</li>
								))}
							</ul>
						</PanelBody>
					</Panel>
				</div>
			</PageBody>
		</>
	);
}

function HubRow({
	to,
	label,
	detail,
	value,
	tone,
}: {
	to: "/residence" | "/mentorship" | "/student-life";
	label: string;
	detail: string;
	value: number;
	tone?: "danger" | "warn";
}) {
	return (
		<li>
			<Link
				to={to}
				className="flex items-center gap-3 py-2.5 transition-colors hover:bg-panel-muted"
			>
				<div className="min-w-0 flex-1">
					<p className="truncate text-sm font-medium text-ink">{label}</p>
					<p className="truncate text-xs text-muted">{detail}</p>
				</div>
				<span
					className={cx(
						"numeric text-sm font-semibold",
						tone === "danger"
							? "text-risk-critical"
							: tone === "warn"
								? "text-risk-medium"
								: "text-ink",
					)}
				>
					{value}
				</span>
				<ArrowRight size={14} className="text-faint" />
			</Link>
		</li>
	);
}
