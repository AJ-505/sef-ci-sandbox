import type { api } from "@convex/_generated/api";
import type { Severity, StaffLayer } from "@convex/constants";
import { UNIT_LABELS } from "@convex/constants";
import { mayHandle as mayHandleIssue } from "@convex/states";
import { Link } from "@tanstack/react-router";
import type { FunctionReturnType } from "convex/server";
import { Avatar, cx, RiskBadge } from "@/design-system/ui";
import type { Staff } from "@/lib/session";

const DAY = 86_400_000;

export type Issue = FunctionReturnType<typeof api.issues.open>[number];

export const DESK_LABELS: Record<StaffLayer, string> = {
	vc: "Vice-Chancellor's office",
	director: "Director's office",
	officer: "Officers",
};

export const SEVERITY_WORDS: Record<Severity, string> = {
	critical: "Critical",
	high: "High",
	medium: "Medium",
	low: "Low",
};

const LAYER_RANK: Record<StaffLayer, number> = {
	officer: 0,
	director: 1,
	vc: 2,
};

export type Viewer = { _id: string; layer: StaffLayer };

export function canHandle(actor: Viewer, issue: Issue) {
	return mayHandleIssue(
		{ _id: actor._id, layer: actor.layer },
		{
			status: issue.status,
			layer: issue.layer,
			assignedStaffId: issue.staffId,
		},
	);
}

export function canAssignTo(actor: Viewer, member: Staff) {
	return (
		actor.layer !== "officer" &&
		LAYER_RANK[member.layer] <= LAYER_RANK[actor.layer]
	);
}

export function isLate(issue: Issue, now: number) {
	return issue.status !== "resolved" && issue.dueAt < now;
}

export function holderText(issue: Issue) {
	if (issue.staffName) return issue.staffName;
	return `${DESK_LABELS[issue.layer]}, nobody named yet`;
}

export function DueText({
	dueAt,
	now,
	className,
}: {
	dueAt: number;
	now: number;
	className?: string;
}) {
	const days = Math.round((dueAt - now) / DAY);
	const late = dueAt < now;
	const text = late
		? days === 0
			? "Due today"
			: `${-days} ${-days === 1 ? "day" : "days"} late`
		: days === 0
			? "Due today"
			: `Due in ${days} ${days === 1 ? "day" : "days"}`;
	return (
		<span
			className={cx(
				"whitespace-nowrap text-xs",
				late ? "font-medium text-risk-critical" : "text-muted",
				className,
			)}
		>
			{text}
		</span>
	);
}

export function IssueLine({ issue, now }: { issue: Issue; now: number }) {
	return (
		<Link
			to="/issues/$alertId"
			params={{ alertId: issue._id }}
			className="-mx-2 flex items-center gap-3 rounded-md px-2 py-2.5 transition-colors hover:bg-panel-muted"
		>
			<Avatar name={issue.studentName} size={32} />
			<div className="min-w-0 flex-1">
				<p className="truncate text-sm font-medium text-ink">{issue.summary}</p>
				<p className="truncate text-xs text-muted">
					{issue.studentName} · {UNIT_LABELS[issue.unit]} · {holderText(issue)}
				</p>
			</div>
			<DueText dueAt={issue.dueAt} now={now} className="hidden sm:block" />
			<RiskBadge level={issue.severity} />
		</Link>
	);
}

export function minuteNow() {
	return Math.floor(Date.now() / 60_000) * 60_000;
}

export function suggestedStaff(issue: Issue, people: Array<Staff>) {
	const sameUnit = people
		.filter(
			(member) => member.layer === "officer" && member.unit === issue.unit,
		)
		.sort((a, b) => a.openCount - b.openCount);
	return sameUnit[0] ?? people.find((member) => member.layer === "officer");
}
