import type { Id } from "@convex/_generated/dataModel";
import { UNIT_LABELS } from "@convex/constants";
import { useConvexMutation } from "@convex-dev/react-query";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import {
	Avatar,
	Button,
	EmptyState,
	Panel,
	PanelBody,
	PanelHeader,
	RiskBadge,
	Select,
} from "@/design-system/ui";
import {
	canAssignTo,
	DueText,
	type Issue,
	minuteNow,
	suggestedStaff,
} from "@/issues/parts";
import { errorText } from "@/lib/errors";
import { api, convexQuery } from "@/lib/queries";
import { type Staff, useActor } from "@/lib/session";
import { PageBody, PageHeader } from "@/shell/AppShell";

export function AssignmentPage() {
	const { actor, token } = useActor();
	const { data: open } = useSuspenseQuery(convexQuery(api.issues.open, {}));
	const { data: staff } = useSuspenseQuery(convexQuery(api.issues.staff, {}));
	const now = minuteNow();

	const waiting = open.filter(
		(issue) => issue.layer === actor.layer && !issue.staffId,
	);
	const people = staff.filter((member) => canAssignTo(actor, member));
	const officers = staff.filter((member) => member.layer === "officer");

	return (
		<>
			<PageHeader
				title="Assign work"
				description="Give each waiting issue to the right person. The suggested person works in the right office and has the fewest open issues."
			/>
			<PageBody className="grid grid-cols-1 gap-5 xl:grid-cols-3">
				<div className="xl:col-span-2">
					{actor.layer === "officer" ? (
						<EmptyState
							title="Only the director's office and the Vice-Chancellor's office hand out work"
							description="Switch person at the bottom of the menu to see this board."
						/>
					) : (
						<Panel>
							<PanelHeader
								title={`Waiting for someone (${waiting.length})`}
								description="Most serious first. Press Assign to accept the suggestion, or pick someone else."
							/>
							<PanelBody>
								{waiting.length === 0 ? (
									<EmptyState
										title="Nothing is waiting"
										description="Every issue at your office has a person on it."
									/>
								) : (
									<ul className="divide-y divide-border">
										{waiting.map((issue) => (
											<WaitingRow
												key={issue._id}
												issue={issue}
												people={people}
												token={token}
												now={now}
											/>
										))}
									</ul>
								)}
							</PanelBody>
						</Panel>
					)}
				</div>
				<Workload officers={officers} />
			</PageBody>
		</>
	);
}

function WaitingRow({
	issue,
	people,
	token,
	now,
}: {
	issue: Issue;
	people: Array<Staff>;
	token: string;
	now: number;
}) {
	const [staffId, setStaffId] = useState<string>(
		suggestedStaff(issue, people)?._id ?? "",
	);
	const assign = useMutation({
		mutationFn: useConvexMutation(api.issues.assign),
	});

	return (
		<li className="flex flex-col gap-2 py-3 lg:flex-row lg:items-center lg:gap-4">
			<Link
				to="/issues/$alertId"
				params={{ alertId: issue._id }}
				className="group flex min-w-0 flex-1 items-center gap-3"
			>
				<RiskBadge level={issue.severity} />
				<span className="min-w-0">
					<span className="block truncate text-sm font-medium text-ink group-hover:text-accent">
						{issue.summary}
					</span>
					<span className="block truncate text-xs text-muted">
						{issue.studentName} · {UNIT_LABELS[issue.unit]} ·{" "}
						<DueText dueAt={issue.dueAt} now={now} />
					</span>
				</span>
			</Link>
			<div className="flex items-center gap-2">
				<Select
					value={staffId}
					onChange={setStaffId}
					ariaLabel={`Who should take: ${issue.summary}`}
					className="w-56"
					options={people.map((member) => ({
						value: member._id,
						label: `${member.fullName} (${member.openCount})`,
					}))}
				/>
				<Button
					variant="primary"
					disabled={!staffId || assign.isPending}
					onClick={() =>
						assign.mutate({
							alertId: issue._id,
							token,
							staffId: staffId as Id<"staff">,
						})
					}
				>
					{assign.isPending ? "Saving" : "Assign"}
				</Button>
			</div>
			{assign.error ? (
				<p className="text-xs text-risk-critical">{errorText(assign.error)}</p>
			) : null}
		</li>
	);
}

function Workload({ officers }: { officers: Array<Staff> }) {
	const most = Math.max(1, ...officers.map((member) => member.openCount));
	const sorted = [...officers].sort((a, b) => b.openCount - a.openCount);

	return (
		<Panel>
			<PanelHeader
				title="How busy each officer is"
				description="Open issues each officer holds now."
			/>
			<PanelBody>
				<ul className="flex flex-col gap-3">
					{sorted.map((member) => (
						<li key={member._id} className="flex items-center gap-3">
							<Avatar name={member.fullName} size={28} />
							<div className="min-w-0 flex-1">
								<div className="flex items-baseline justify-between gap-2">
									<span className="truncate text-sm text-ink">
										{member.fullName}
									</span>
									<span className="numeric text-sm font-semibold text-ink">
										{member.openCount}
									</span>
								</div>
								<p className="truncate text-[11px] text-muted">
									{member.unit ? UNIT_LABELS[member.unit] : member.title}
								</p>
								<div className="mt-1 h-1.5 rounded-full bg-panel-muted">
									<div
										className="h-1.5 rounded-full bg-accent"
										style={{ width: `${(member.openCount / most) * 100}%` }}
									/>
								</div>
							</div>
						</li>
					))}
				</ul>
			</PanelBody>
		</Panel>
	);
}
