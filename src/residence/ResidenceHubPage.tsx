import type { Id } from "@convex/_generated/dataModel";
import type {
	HousingIssueStatus,
	HousingIssueType,
	Severity,
} from "@convex/constants";
import {
	HOUSING_ISSUE_STATUS_LABELS,
	HOUSING_ISSUE_TYPE_LABELS,
	HUB_DESCRIPTIONS,
} from "@convex/constants";
import { HOUSING_ISSUE_TRANSITIONS } from "@convex/states";
import { useConvexMutation } from "@convex-dev/react-query";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Suspense, useState } from "react";
import { MetricCard } from "@/design-system/metrics";
import {
	Avatar,
	Badge,
	Button,
	EmptyState,
	Panel,
	PanelBody,
	PanelHeader,
	RiskBadge,
	Select,
	Skeleton,
} from "@/design-system/ui";
import { HubCoverage } from "@/hubs/HubCoverage";
import { errorText } from "@/lib/errors";
import {
	formatCompact,
	formatDate,
	formatPercent,
	relativeTime,
} from "@/lib/format";
import { api, convexQuery } from "@/lib/queries";
import { useActor } from "@/lib/session";
import { PageBody, PageHeader } from "@/shell/AppShell";

const ANY = "all";

type HostelRow = {
	_id: Id<"hostels">;
	name: string;
	gender: string;
	capacity: number;
	location: string;
	amenities: string[];
	occupants: number;
	occupancy: number;
	openIssues: number;
};

type IssueRow = {
	_id: Id<"housingIssues">;
	type: HousingIssueType;
	severity: Severity;
	status: HousingIssueStatus;
	title: string;
	detail: string;
	reportedAt: number;
	studentId: Id<"students">;
	studentName: string;
	studentNumber: string;
	hostelName: string;
};

type ResidentRow = {
	_id: Id<"residenceAssignments">;
	studentId: Id<"students">;
	studentName: string;
	studentNumber: string;
	programme: string;
	hostelName: string;
	room: string;
	bedSpace: number;
	checkInAt: number;
};

export function ResidenceHubPage() {
	const { data: summary } = useSuspenseQuery(
		convexQuery(api.residence.hubSummary, {}),
	);
	const { data: hostels } = useSuspenseQuery(
		convexQuery(api.residence.hostels, {}),
	);
	const { data: residents } = useSuspenseQuery(
		convexQuery(api.residence.residents, {}),
	);

	return (
		<>
			<PageHeader
				title="Residence Life"
				description={HUB_DESCRIPTIONS.residence}
			/>
			<PageBody className="flex flex-col gap-5">
				<HubCoverage
					title="Students seen in residence"
					description="What wardens and hall staff actually recorded, not what the hostel list says."
					sources={["residence_life"]}
					recordCategory="residence_visit"
				/>

				<div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
					<MetricCard
						label="Residents"
						value={formatCompact(summary.residents)}
						caption="Active allocations"
					/>
					<MetricCard
						label="Hostels"
						value={formatCompact(summary.hostels)}
						caption="Halls on record"
					/>
					<MetricCard
						label="Occupancy"
						value={formatPercent(summary.occupancyRate)}
						caption="Beds against capacity"
					/>
					<MetricCard
						label="Open issues"
						value={formatCompact(summary.openIssues)}
						tone="warn"
						caption={`${summary.criticalIssues} critical`}
					/>
					<MetricCard
						label="Critical issues"
						value={formatCompact(summary.criticalIssues)}
						tone="danger"
						caption="Immediate escalation"
					/>
				</div>

				<HostelGrid hostels={hostels} />
				<IssuesPanel />
				<ResidentTable residents={residents} />
			</PageBody>
		</>
	);
}

function HostelGrid({ hostels }: { hostels: HostelRow[] }) {
	return (
		<Panel>
			<PanelHeader
				title="Occupancy by hall"
				description={`${hostels.length} halls, ranked by occupancy`}
			/>
			<PanelBody>
				{hostels.length === 0 ? (
					<EmptyState
						title="No halls on record"
						description="Hostels appear once they are added to the estate."
					/>
				) : (
					<div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
						{hostels.map((hostel) => (
							<div
								key={hostel._id}
								className="flex flex-col gap-3 rounded-md border border-border p-4"
							>
								<div className="flex items-start justify-between gap-3">
									<div className="min-w-0">
										<h3 className="truncate text-sm font-semibold text-ink">
											{hostel.name}
										</h3>
										<p className="mt-0.5 truncate text-xs text-muted">
											{hostel.location}
										</p>
									</div>
									<Badge tone="outline" className="capitalize">
										{hostel.gender}
									</Badge>
								</div>

								<div className="flex items-center gap-3">
									<div className="h-2 flex-1 overflow-hidden rounded-full bg-panel-muted">
										<span
											className="block h-full rounded-full bg-accent"
											style={{
												width: `${Math.min(Math.max(hostel.occupancy * 100, 2), 100)}%`,
											}}
										/>
									</div>
									<span className="numeric text-xs font-medium text-ink-soft">
										{formatPercent(hostel.occupancy)}
									</span>
								</div>

								<div className="flex items-center justify-between text-[11px] text-muted">
									<span className="numeric">
										{hostel.occupants} / {hostel.capacity} beds
									</span>
									<span
										className={
											hostel.openIssues > 0 ? "text-risk-high" : undefined
										}
									>
										{hostel.openIssues} open{" "}
										{hostel.openIssues === 1 ? "issue" : "issues"}
									</span>
								</div>

								{hostel.amenities.length > 0 ? (
									<div className="flex flex-wrap gap-1.5">
										{hostel.amenities.slice(0, 4).map((amenity) => (
											<Badge key={amenity}>{amenity}</Badge>
										))}
									</div>
								) : null}
							</div>
						))}
					</div>
				)}
			</PanelBody>
		</Panel>
	);
}

function IssuesPanel() {
	const { token } = useActor();
	const [status, setStatus] = useState(ANY);
	const [type, setType] = useState(ANY);

	return (
		<Panel>
			<PanelHeader
				title="Housing issues"
				description="Newest reports across every hall, update status inline"
			/>
			<PanelBody className="flex flex-col gap-4">
				<div className="flex flex-wrap items-center gap-2">
					<Select
						ariaLabel="Filter by issue status"
						value={status}
						onChange={setStatus}
						options={[
							{ value: ANY, label: "Any status" },
							...Object.entries(HOUSING_ISSUE_STATUS_LABELS).map(
								([value, label]) => ({ value, label }),
							),
						]}
						className="h-9"
					/>
					<Select
						ariaLabel="Filter by issue type"
						value={type}
						onChange={setType}
						options={[
							{ value: ANY, label: "All types" },
							...Object.entries(HOUSING_ISSUE_TYPE_LABELS).map(
								([value, label]) => ({ value, label }),
							),
						]}
						className="h-9"
					/>
				</div>
				<Suspense fallback={<IssueSkeleton />}>
					<IssueFeed
						token={token}
						status={status === ANY ? undefined : (status as HousingIssueStatus)}
						type={type === ANY ? undefined : (type as HousingIssueType)}
					/>
				</Suspense>
			</PanelBody>
		</Panel>
	);
}

function IssueSkeleton() {
	return (
		<div className="flex flex-col gap-2">
			{["one", "two", "three", "four", "five"].map((key) => (
				<Skeleton key={key} className="h-14 w-full" />
			))}
		</div>
	);
}

function IssueFeed({
	token,
	status,
	type,
}: {
	token: string;
	status?: HousingIssueStatus;
	type?: HousingIssueType;
}) {
	const { data: issues } = useSuspenseQuery(
		convexQuery(api.residence.issues, { status, type }),
	);

	if (issues.length === 0) {
		return (
			<EmptyState
				title="No housing issues match"
				description="Adjust the status or type filter."
			/>
		);
	}

	return (
		<div className="overflow-x-auto">
			<table className="w-full border-collapse text-left text-sm">
				<thead>
					<tr className="border-b border-border text-[11px] tracking-wide text-muted uppercase">
						<th className="py-2 pr-3 font-medium">Severity</th>
						<th className="py-2 pr-3 font-medium">Issue</th>
						<th className="py-2 pr-3 font-medium">Student</th>
						<th className="py-2 pr-3 font-medium">Hostel</th>
						<th className="py-2 pr-3 font-medium">Reported</th>
						<th className="py-2 font-medium">Status</th>
					</tr>
				</thead>
				<tbody className="divide-y divide-border">
					{issues.map((issue: IssueRow) => (
						<tr key={issue._id} className="align-top">
							<td className="py-3 pr-3">
								<RiskBadge level={issue.severity} />
							</td>
							<td className="max-w-xs py-3 pr-3">
								<div className="flex flex-wrap items-center gap-2">
									<span className="text-sm font-medium text-ink">
										{issue.title}
									</span>
									<Badge tone="outline">
										{HOUSING_ISSUE_TYPE_LABELS[issue.type]}
									</Badge>
								</div>
								<p className="mt-0.5 text-xs text-muted">{issue.detail}</p>
							</td>
							<td className="py-3 pr-3">
								<Link
									to="/students/$studentId"
									params={{ studentId: issue.studentId }}
									className="text-sm font-medium text-accent hover:underline"
								>
									{issue.studentName}
								</Link>
								<p className="mt-0.5 text-[11px] text-faint">
									{issue.studentNumber}
								</p>
							</td>
							<td className="py-3 pr-3 text-xs text-ink-soft">
								{issue.hostelName}
							</td>
							<td className="py-3 pr-3 text-xs whitespace-nowrap text-muted">
								{relativeTime(issue.reportedAt)}
							</td>
							<td className="py-3">
								<IssueActions issue={issue} token={token} />
							</td>
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}

/**
 * Only the moves the server allows are offered, and a closing note is
 * asked for before an issue is marked as solved.
 */
function IssueActions({ issue, token }: { issue: IssueRow; token: string }) {
	const setStatus = useMutation({
		mutationFn: useConvexMutation(api.residence.setIssueStatus),
	});
	const [target, setTarget] = useState<HousingIssueStatus | null>(null);
	const [note, setNote] = useState("");
	const next = HOUSING_ISSUE_TRANSITIONS[issue.status];

	if (next.length === 0) {
		return (
			<span className="text-xs text-muted">
				{issue.status === "resolved" ? "Closed" : issue.status}
			</span>
		);
	}

	return (
		<div className="flex w-56 flex-col gap-2">
			<div className="flex flex-wrap gap-1.5">
				{next.map((status) => (
					<Button
						key={status}
						variant="outline"
						onClick={() => {
							setTarget(status);
							setNote("");
						}}
					>
						{HOUSING_ISSUE_STATUS_LABELS[status]}
					</Button>
				))}
			</div>
			{target ? (
				<div className="flex flex-col gap-1.5">
					<textarea
						value={note}
						onChange={(event) => setNote(event.target.value)}
						placeholder={
							target === "resolved"
								? "What was done to solve it?"
								: "What is being done?"
						}
						aria-label={`Note for ${issue.title}`}
						rows={2}
						className="w-full resize-y rounded-md border border-border bg-panel px-2 py-1.5 text-xs text-ink placeholder:text-faint focus:border-accent focus:outline-none"
					/>
					<div className="flex gap-1.5">
						<Button
							variant="primary"
							onClick={() =>
								setStatus.mutate(
									{
										token,
										issueId: issue._id,
										status: target,
										note: note.trim() || undefined,
									},
									{ onSuccess: () => setTarget(null) },
								)
							}
							disabled={
								setStatus.isPending || (target === "resolved" && !note.trim())
							}
						>
							Save
						</Button>
						<Button variant="ghost" onClick={() => setTarget(null)}>
							Cancel
						</Button>
					</div>
					{setStatus.error ? (
						<span className="text-xs text-risk-critical">
							{errorText(setStatus.error)}
						</span>
					) : null}
				</div>
			) : null}
		</div>
	);
}

function ResidentTable({ residents }: { residents: ResidentRow[] }) {
	return (
		<Panel>
			<PanelHeader
				title="Residents"
				description={`${residents.length} active allocations, grouped by hall`}
			/>
			<PanelBody>
				{residents.length === 0 ? (
					<EmptyState
						title="No residents allocated"
						description="Active allocations will appear here."
					/>
				) : (
					<div className="overflow-x-auto">
						<table className="w-full border-collapse text-left text-sm">
							<thead>
								<tr className="border-b border-border text-[11px] tracking-wide text-muted uppercase">
									<th className="py-2 pr-3 font-medium">Student</th>
									<th className="py-2 pr-3 font-medium">Hostel</th>
									<th className="py-2 pr-3 font-medium">Room</th>
									<th className="py-2 pr-3 font-medium">Bed</th>
									<th className="py-2 font-medium">Checked in</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-border">
								{residents.map((resident) => (
									<tr key={resident._id}>
										<td className="py-2.5 pr-3">
											<Link
												to="/students/$studentId"
												params={{ studentId: resident.studentId }}
												className="flex items-center gap-2.5"
											>
												<Avatar name={resident.studentName} size={30} />
												<span className="flex min-w-0 flex-col">
													<span className="truncate text-sm font-medium text-ink">
														{resident.studentName}
													</span>
													<span className="truncate text-[11px] text-muted">
														{resident.studentNumber} · {resident.programme}
													</span>
												</span>
											</Link>
										</td>
										<td className="py-2.5 pr-3 text-xs text-ink-soft">
											{resident.hostelName}
										</td>
										<td className="numeric py-2.5 pr-3 text-xs text-ink-soft">
											{resident.room}
										</td>
										<td className="numeric py-2.5 pr-3 text-xs text-ink-soft">
											{resident.bedSpace}
										</td>
										<td className="py-2.5 text-xs whitespace-nowrap text-muted">
											{formatDate(resident.checkInAt)}
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				)}
			</PanelBody>
		</Panel>
	);
}
