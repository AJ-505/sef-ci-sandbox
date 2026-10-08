import { DOMAIN_LABELS, TOUCHPOINT_LABELS } from "@convex/constants";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { MetricCard } from "@/design-system/metrics";
import { Badge, Panel, PanelBody } from "@/design-system/ui";
import { formatCompact, relativeTime } from "@/lib/format";
import { api, convexQuery } from "@/lib/queries";
import { DOMAIN_COLOR_VAR, TOUCHPOINT_GROUP } from "@/lib/risk";
import { PageBody, PageHeader } from "@/shell/AppShell";

export function TouchpointsPage() {
	const { data: stats } = useSuspenseQuery(
		convexQuery(api.analytics.touchpointStats, {}),
	);
	const { data: overview } = useSuspenseQuery(
		convexQuery(api.analytics.overview, {}),
	);

	const totalSignals = stats.reduce((sum, row) => sum + row.count, 0);
	const activeCount = stats.filter((row) => row.active).length;
	const maxCount = Math.max(...stats.map((row) => row.count), 1);

	return (
		<>
			<PageHeader
				title="Student touchpoints"
				description="Every interaction creates data. Twelve sources feed the experience warehouse automatically."
			/>
			<PageBody className="flex flex-col gap-5">
				<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
					<MetricCard
						label="Touchpoints"
						value={`${activeCount} / ${stats.length}`}
						caption="Active in the last 30 days"
					/>
					<MetricCard
						label="Signals captured"
						value={formatCompact(totalSignals)}
						caption="Across all sources"
					/>
					<MetricCard
						label="Last 30 days"
						value={formatCompact(overview.signalsLast30Days)}
						caption="Fresh signals"
					/>
					<MetricCard
						label="Domains"
						value="7"
						caption="Academic to co-curricular"
					/>
				</div>

				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
					{stats
						.slice()
						.sort((a, b) => b.count - a.count)
						.map((row) => {
							const domain = TOUCHPOINT_GROUP[row.source];
							const color = DOMAIN_COLOR_VAR[domain];
							return (
								<Link
									key={row.source}
									to="/touchpoints/$source"
									params={{ source: row.source }}
									className="block transition-opacity hover:opacity-90"
								>
									<Panel>
										<PanelBody className="pt-4">
											<div className="flex items-start justify-between gap-3">
												<div className="flex items-center gap-2.5">
													<span
														className="grid size-8 place-items-center rounded-md text-xs font-bold"
														style={{
															background: `color-mix(in srgb, ${color} 15%, transparent)`,
															color,
														}}
													>
														{TOUCHPOINT_LABELS[row.source]
															.split(" ")
															.map((word) => word[0])
															.slice(0, 2)
															.join("")}
													</span>
													<div>
														<p className="text-sm font-medium text-ink">
															{TOUCHPOINT_LABELS[row.source]}
														</p>
														<p className="text-[11px] text-muted">
															{DOMAIN_LABELS[domain]}
														</p>
													</div>
												</div>
												<Badge tone={row.active ? "accent" : "neutral"}>
													{row.active ? "Active" : "Idle"}
												</Badge>
											</div>
											<div className="mt-4 flex items-end justify-between">
												<div>
													<p className="numeric text-2xl font-semibold text-ink">
														{formatCompact(row.count)}
													</p>
													<p className="text-[11px] text-muted">
														signals captured
													</p>
												</div>
												<div className="text-right">
													<p className="numeric text-sm font-medium text-risk-high">
														{row.negative}
													</p>
													<p className="text-[11px] text-muted">flagged</p>
												</div>
											</div>
											<div className="mt-3 h-1.5 overflow-hidden rounded-full bg-panel-muted">
												<span
													className="block h-full rounded-full"
													style={{
														width: `${(row.count / maxCount) * 100}%`,
														background: color,
													}}
												/>
											</div>
											<p className="mt-2 text-[11px] text-muted">
												Last signal {relativeTime(row.lastAt)}
											</p>
										</PanelBody>
									</Panel>
								</Link>
							);
						})}
				</div>
			</PageBody>
		</>
	);
}
