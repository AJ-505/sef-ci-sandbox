import type { Severity } from "@convex/constants";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { cx, Panel, PanelBody } from "@/design-system/ui";
import { formatDecimal, formatPercent } from "@/lib/format";
import { api, convexQuery } from "@/lib/queries";
import { RISK_TEXT } from "@/lib/risk";
import { useActor } from "@/lib/session";
import { PageBody, PageHeader } from "@/shell/AppShell";

function band(rate: number): Severity {
	if (rate < 0.12) return "low";
	if (rate < 0.22) return "medium";
	if (rate < 0.35) return "high";
	return "critical";
}

export function SchoolsPage() {
	const { token } = useActor();
	const { data: schools } = useSuspenseQuery(
		convexQuery(api.analytics.schoolBreakdown, { token }),
	);
	const totalStudents = schools.reduce((sum, row) => sum + row.students, 0);
	const totalAtRisk = schools.reduce((sum, row) => sum + row.atRisk, 0);

	return (
		<>
			<PageHeader
				title="Schools"
				description="How each school is doing, for deans and heads of unit."
			/>
			<PageBody className="flex flex-col gap-5">
				<div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
					{schools.map((school) => {
						const level = band(school.atRiskRate);
						return (
							<Panel key={school.school}>
								<PanelBody className="pt-4">
									<div className="flex items-start justify-between gap-3">
										<h2 className="text-sm font-semibold text-ink">
											{school.school}
										</h2>
										<span
											className={cx(
												"numeric text-xs font-semibold",
												RISK_TEXT[level],
											)}
										>
											{formatPercent(school.atRiskRate)}
										</span>
									</div>
									<p className="mt-0.5 text-[11px] text-muted">
										share of students at high or critical risk
									</p>

									<div className="mt-4 h-2 overflow-hidden rounded-full bg-panel-muted">
										<span
											className={cx(
												"block h-full rounded-full",
												`bg-risk-${level}`,
											)}
											style={{
												width: `${Math.max(school.atRiskRate * 100, 4)}%`,
											}}
										/>
									</div>

									<dl className="mt-4 grid grid-cols-3 gap-3">
										<Cell label="Students" value={String(school.students)} />
										<Cell label="At risk" value={String(school.atRisk)} />
										<Cell
											label="Open issues"
											value={String(school.openAlerts)}
										/>
									</dl>

									<div className="mt-4 flex items-center justify-between border-t border-border pt-3">
										<span className="text-[11px] text-muted">Average GPA</span>
										<span className="numeric text-sm font-medium text-ink">
											{formatDecimal(school.averageGpa)}
										</span>
									</div>

									<Link
										to="/students"
										search={{ school: school.school }}
										className="mt-3 inline-flex text-xs font-medium text-accent hover:underline"
									>
										View {school.students} students
									</Link>
								</PanelBody>
							</Panel>
						);
					})}
				</div>

				<Panel>
					<PanelBody className="flex flex-wrap items-center gap-6 pt-4">
						<div>
							<p className="text-[11px] tracking-wide text-muted uppercase">
								Institution
							</p>
							<p className="numeric mt-1 text-2xl font-semibold text-ink">
								{totalStudents}
							</p>
							<p className="text-[11px] text-muted">students tracked</p>
						</div>
						<div>
							<p className="text-[11px] tracking-wide text-muted uppercase">
								At risk overall
							</p>
							<p className="numeric mt-1 text-2xl font-semibold text-risk-high">
								{totalAtRisk}
							</p>
							<p className="text-[11px] text-muted">
								{formatPercent(totalStudents ? totalAtRisk / totalStudents : 0)}{" "}
								of the cohort
							</p>
						</div>
						<div>
							<p className="text-[11px] tracking-wide text-muted uppercase">
								Schools
							</p>
							<p className="numeric mt-1 text-2xl font-semibold text-ink">
								{schools.length}
							</p>
							<p className="text-[11px] text-muted">reporting units</p>
						</div>
					</PanelBody>
				</Panel>
			</PageBody>
		</>
	);
}

function Cell({ label, value }: { label: string; value: string }) {
	return (
		<div>
			<dt className="text-[11px] text-muted">{label}</dt>
			<dd className="numeric text-lg font-semibold text-ink">{value}</dd>
		</div>
	);
}
