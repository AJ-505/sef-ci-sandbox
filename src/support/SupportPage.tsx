import type { SupportUnit } from "@convex/constants";
import {
	ACTION_STATUS_LABELS,
	SUPPORT_UNITS,
	UNIT_LABELS,
} from "@convex/constants";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import {
	Badge,
	EmptyState,
	Panel,
	PanelBody,
	PanelHeader,
	Select,
	Skeleton,
} from "@/design-system/ui";
import { formatDate } from "@/lib/format";
import { api } from "@/lib/queries";
import { UNIT_COLOR_VAR } from "@/lib/risk";
import { useStaffQuery, useStaffQueryOptions } from "@/lib/session";
import { PageBody, PageHeader } from "@/shell/AppShell";

const ANY = "all";

export function SupportPage() {
	const { data: pipeline } = useStaffQuery(api.analytics.supportPipeline, {});
	const [unit, setUnit] = useState<SupportUnit | typeof ANY>(ANY);
	const [status, setStatus] = useState(ANY);

	const { data: actions, isPending } = useQuery(
		useStaffQueryOptions(api.analytics.supportActionFeed, {
			limit: 80,
			unit: unit === ANY ? undefined : unit,
			status: status === ANY ? undefined : status,
		}),
	);

	const activePipeline = pipeline.filter((row) => row.total > 0);
	const total = pipeline.reduce((sum, row) => sum + row.total, 0);
	const completed = pipeline.reduce((sum, row) => sum + row.completed, 0);
	const active = pipeline.reduce((sum, row) => sum + row.active, 0);

	return (
		<>
			<PageHeader
				title="Support given"
				description="When an issue is raised, we record what was done for the student and follow it to the end."
			/>
			<PageBody className="flex flex-col gap-5">
				<div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
					<Panel className="md:col-span-2">
						<PanelHeader
							title="Open work by office"
							description={`${total} support actions across ${activePipeline.length} offices`}
						/>
						<PanelBody className="flex flex-col gap-3">
							{activePipeline.map((row) => (
								<div key={row.unit} className="flex items-center gap-3">
									<span className="flex items-center gap-2 text-xs text-ink-soft">
										<span
											className="size-2 rounded-full"
											style={{ background: UNIT_COLOR_VAR[row.unit] }}
										/>
										{UNIT_LABELS[row.unit]}
									</span>
									<div className="flex h-2.5 flex-1 overflow-hidden rounded-full bg-panel-muted">
										{row.active > 0 ? (
											<span
												className="h-full bg-accent"
												style={{ width: `${(row.active / row.total) * 100}%` }}
											/>
										) : null}
										{row.pending > 0 ? (
											<span
												className="h-full bg-risk-medium"
												style={{ width: `${(row.pending / row.total) * 100}%` }}
											/>
										) : null}
										{row.completed > 0 ? (
											<span
												className="h-full bg-risk-low"
												style={{
													width: `${(row.completed / row.total) * 100}%`,
												}}
											/>
										) : null}
									</div>
									<span className="numeric w-8 text-right text-xs font-medium text-ink">
										{row.total}
									</span>
								</div>
							))}
						</PanelBody>
					</Panel>

					<div className="grid grid-cols-1 gap-4">
						<Panel>
							<PanelBody className="pt-4">
								<p className="text-[11px] tracking-wide text-muted uppercase">
									Completion rate
								</p>
								<p className="numeric mt-1 text-3xl font-semibold text-ink">
									{total ? Math.round((completed / total) * 100) : 0}%
								</p>
								<p className="mt-1 text-xs text-muted">
									{completed} completed · {active} active
								</p>
							</PanelBody>
						</Panel>
						<div className="flex flex-wrap gap-2">
							<Badge tone="accent">Active {active}</Badge>
							<Badge>
								Pending {pipeline.reduce((sum, row) => sum + row.pending, 0)}
							</Badge>
							<Badge>Completed {completed}</Badge>
						</div>
					</div>
				</div>

				<div className="flex flex-wrap items-center gap-2">
					<Select
						ariaLabel="Filter by unit"
						value={unit}
						onChange={setUnit}
						options={[
							{ value: ANY, label: "All units" },
							...SUPPORT_UNITS.map((value) => ({
								value,
								label: UNIT_LABELS[value],
							})),
						]}
						className="h-9"
					/>
					<Select
						ariaLabel="Filter by status"
						value={status}
						onChange={setStatus}
						options={[
							{ value: ANY, label: "Any status" },
							...Object.entries(ACTION_STATUS_LABELS).map(([value, label]) => ({
								value,
								label,
							})),
						]}
						className="h-9"
					/>
				</div>

				<Panel>
					<PanelBody className="pt-1">
						{isPending ? (
							<div className="flex flex-col gap-2 py-2">
								{Array.from({ length: 5 }, (_, row) => `row-${row}`).map(
									(row) => (
										<Skeleton key={row} className="h-16 w-full" />
									),
								)}
							</div>
						) : (actions ?? []).length === 0 ? (
							<EmptyState
								title="No support actions match"
								description="Adjust the unit or status filter."
							/>
						) : (
							<ul className="divide-y divide-border">
								{(actions ?? []).map((action) => (
									<li
										key={action._id}
										className="flex flex-wrap items-start gap-3 py-3"
									>
										<span
											className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-md text-xs font-semibold"
											style={{
												background: `color-mix(in srgb, ${UNIT_COLOR_VAR[action.unit]} 16%, transparent)`,
												color: UNIT_COLOR_VAR[action.unit],
											}}
										>
											{UNIT_LABELS[action.unit].slice(0, 2)}
										</span>
										<div className="min-w-0 flex-1">
											<div className="flex flex-wrap items-center gap-2">
												<span className="text-sm font-medium text-ink">
													{action.title}
												</span>
												<Badge
													tone={
														action.status === "completed" ? "accent" : "neutral"
													}
												>
													{ACTION_STATUS_LABELS[action.status]}
												</Badge>
											</div>
											<p className="mt-0.5 text-xs text-muted">
												{action.notes}
											</p>
											{action.outcome ? (
												<p className="mt-1 text-xs text-ink-soft">
													Outcome: {action.outcome}
												</p>
											) : null}
										</div>
										<div className="flex flex-col items-end gap-1 text-right">
											<Link
												to="/students/$studentId"
												params={{ studentId: action.studentId }}
												className="text-sm font-medium text-accent hover:underline"
											>
												{action.studentName}
											</Link>
											<span className="numeric text-[11px] text-faint">
												{formatDate(action.openedAt)}
											</span>
										</div>
									</li>
								))}
							</ul>
						)}
					</PanelBody>
				</Panel>
			</PageBody>
		</>
	);
}
