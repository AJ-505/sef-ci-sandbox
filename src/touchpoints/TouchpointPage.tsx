import type { TouchpointKey } from "@convex/constants";
import { DOMAIN_LABELS, TOUCHPOINT_LABELS } from "@convex/constants";
import { ArrowLeft } from "@phosphor-icons/react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, useParams } from "@tanstack/react-router";
import { MetricCard } from "@/design-system/metrics";
import {
	Badge,
	EmptyState,
	Panel,
	PanelBody,
	PanelHeader,
	RiskBadge,
} from "@/design-system/ui";
import { relativeTime } from "@/lib/format";
import { api, convexQuery } from "@/lib/queries";
import { DOMAIN_COLOR_VAR, TOUCHPOINT_GROUP } from "@/lib/risk";
import { useActor } from "@/lib/session";
import { PageBody, PageHeader } from "@/shell/AppShell";

export function TouchpointPage() {
	const { token } = useActor();
	const { source: sourceParam } = useParams({ from: "/touchpoints/$source" });
	const source = sourceParam as TouchpointKey;
	const { data } = useSuspenseQuery(
		convexQuery(api.analytics.touchpointDetail, { token, source }),
	);
	const { data: stats } = useSuspenseQuery(
		convexQuery(api.analytics.touchpointStats, { token }),
	);

	const stat = stats.find((row) => row.source === source);
	const domain = TOUCHPOINT_GROUP[source];
	const color = DOMAIN_COLOR_VAR[domain];
	const flagged = data.counts.high + data.counts.critical;

	return (
		<>
			<div className="border-b border-border px-5 pt-4 md:px-8">
				<Link
					to="/touchpoints"
					className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink"
				>
					<ArrowLeft size={14} weight="bold" />
					Back to where records come from
				</Link>
			</div>
			<PageHeader
				title={TOUCHPOINT_LABELS[source]}
				description={`${DOMAIN_LABELS[domain]} domain · ${stat?.count ?? 0} records collected`}
				actions={
					<Badge tone={stat?.active ? "accent" : "neutral"}>
						{stat?.active ? "Active" : "Idle"}
					</Badge>
				}
			/>

			<PageBody className="flex flex-col gap-5">
				<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
					<MetricCard
						label="Records collected"
						value={String(stat?.count ?? 0)}
						caption="All time"
					/>
					<MetricCard
						label="Flagged"
						value={String(stat?.negative ?? 0)}
						tone="danger"
						caption="High or critical"
					/>
					<MetricCard
						label="Recent"
						value={String(data.recent.length)}
						caption="Latest records"
					/>
					<MetricCard
						label="Last record"
						value={relativeTime(stat?.lastAt ?? 0)}
						caption="Most recent"
					/>
				</div>

				<Panel>
					<PanelHeader
						title="Recent records"
						description={`Latest records from ${TOUCHPOINT_LABELS[source]}`}
					/>
					<PanelBody className="pt-0">
						{data.recent.length === 0 ? (
							<EmptyState
								title="Nothing recorded yet"
								description="Nothing has come in from here yet."
							/>
						) : (
							<ul className="divide-y divide-border">
								{data.recent.map((signal) => (
									<li
										key={signal._id}
										className="flex items-start justify-between gap-4 py-3"
									>
										<div className="flex min-w-0 flex-col gap-1">
											<p className="text-sm font-medium text-ink">
												{signal.title}
											</p>
											<p className="text-xs text-muted">{signal.detail}</p>
											<Link
												to="/students/$studentId"
												params={{ studentId: signal.studentId }}
												className="text-xs font-medium hover:underline"
												style={{ color }}
											>
												{signal.studentName}
											</Link>
										</div>
										<div className="flex shrink-0 flex-col items-end gap-2">
											<RiskBadge level={signal.severity} />
											<span className="text-[11px] text-muted">
												{relativeTime(signal.occurredAt)}
											</span>
										</div>
									</li>
								))}
							</ul>
						)}
					</PanelBody>
				</Panel>

				<p className="text-[11px] text-muted">
					{flagged} of the latest {data.recent.length} records are high or
					critical.
				</p>
			</PageBody>
		</>
	);
}
