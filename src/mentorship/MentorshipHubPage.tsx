import type { MentorStatus } from "@convex/constants";
import {
	HUB_DESCRIPTIONS,
	MENTOR_STATUS_LABELS,
	MENTORSHIP_REQUEST_STATUS_LABELS,
} from "@convex/constants";
import { useConvexMutation } from "@convex-dev/react-query";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { MetricCard } from "@/design-system/metrics";
import {
	Avatar,
	Badge,
	Button,
	EmptyState,
	Panel,
	PanelBody,
	PanelHeader,
	Select,
} from "@/design-system/ui";
import { HubCoverage } from "@/hubs/HubCoverage";
import { formatNumber, formatPercent, relativeTime } from "@/lib/format";
import { api, convexQuery } from "@/lib/queries";
import { useActor } from "@/lib/session";
import { PageBody, PageHeader } from "@/shell/AppShell";

const MENTOR_TONE: Record<MentorStatus, "accent" | "neutral" | "outline"> = {
	available: "accent",
	at_capacity: "neutral",
	inactive: "outline",
};

export function MentorshipHubPage() {
	const { token } = useActor();
	const { data: summary } = useSuspenseQuery(
		convexQuery(api.mentorship.hubSummary, {}),
	);
	const { data: requestRows } = useSuspenseQuery(
		convexQuery(api.mentorship.requests, {}),
	);
	const { data: mentors } = useSuspenseQuery(
		convexQuery(api.mentorship.mentorDirectory, {}),
	);
	const { data: assignmentRows } = useSuspenseQuery(
		convexQuery(api.mentorship.assignments, {}),
	);

	const assignMentor = useMutation({
		mutationFn: useConvexMutation(api.mentorship.assignMentor),
	});
	const setAssignmentStatus = useMutation({
		mutationFn: useConvexMutation(api.mentorship.setAssignmentStatus),
	});
	const logSession = useMutation({
		mutationFn: useConvexMutation(api.mentorship.logSession),
	});
	const declineRequest = useMutation({
		mutationFn: useConvexMutation(api.mentorship.declineRequest),
	});

	const [openRequestId, setOpenRequestId] = useState<string | null>(null);
	const [selectedMentorId, setSelectedMentorId] = useState("");

	const availableMentors = mentors.filter(
		(mentor) => mentor.status === "available" && mentor.remainingCapacity > 0,
	);

	return (
		<>
			<PageHeader
				title="Mentorship"
				description={HUB_DESCRIPTIONS.mentorship}
			/>
			<PageBody className="flex flex-col gap-5">
				<HubCoverage
					title="Students met by a mentor"
					description="Meetings that were written down. A mentor who never records is invisible here."
					sources={["mentoring"]}
					recordCategory="mentor_meeting"
				/>

				<div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
					<MetricCard
						label="Mentors"
						value={formatNumber(summary.mentors)}
						caption={`${summary.availableMentors} available now`}
					/>
					<MetricCard
						label="Available"
						value={formatNumber(summary.availableMentors)}
						tone="accent"
						caption="Ready to take a pairing"
					/>
					<MetricCard
						label="Active pairings"
						value={formatNumber(summary.activePairings)}
						caption={`${formatPercent(summary.capacityUtilisation)} of capacity`}
					/>
					<MetricCard
						label="Waitlist"
						value={formatNumber(summary.waitlist)}
						tone={summary.waitlist > 0 ? "warn" : "default"}
						caption="Students awaiting a mentor"
					/>
				</div>

				<Panel>
					<PanelHeader
						title="Open requests"
						description={`${requestRows.length} students waiting for a mentor`}
					/>
					<PanelBody className="pt-1">
						{requestRows.length === 0 ? (
							<EmptyState
								title="No open requests"
								description="Every student who asked for a mentor has been matched."
							/>
						) : (
							<ul className="divide-y divide-border">
								{requestRows.map((request) => {
									const expanded = openRequestId === request._id;
									return (
										<li key={request._id} className="py-3">
											<div className="flex flex-wrap items-start gap-3">
												<Avatar name={request.studentName} size={36} />
												<div className="min-w-0 flex-1">
													<div className="flex flex-wrap items-center gap-2">
														<span className="text-sm font-medium text-ink">
															{request.studentName}
														</span>
														<Badge tone="outline">
															{request.studentNumber}
														</Badge>
														<Badge>
															{MENTORSHIP_REQUEST_STATUS_LABELS[request.status]}
														</Badge>
													</div>
													<p className="mt-0.5 text-xs text-muted">
														{request.programme}
													</p>
													<p className="mt-1 text-xs text-ink-soft">
														Focus: {request.requestedFocus}
													</p>
													<p className="mt-0.5 text-xs text-muted">
														{request.reason}
													</p>
												</div>
												<div className="flex flex-col items-end gap-1.5">
													<span className="numeric text-[11px] text-faint">
														{relativeTime(request.createdAt)}
													</span>
													<Button
														variant={expanded ? "ghost" : "primary"}
														onClick={() => {
															setOpenRequestId(expanded ? null : request._id);
															setSelectedMentorId("");
														}}
													>
														{expanded ? "Cancel" : "Assign"}
													</Button>
												</div>
											</div>
											{expanded ? (
												<div className="mt-3 flex flex-wrap items-center gap-2 pl-11">
													<Select
														ariaLabel={`Select a mentor for ${request.studentName}`}
														value={selectedMentorId}
														onChange={setSelectedMentorId}
														options={[
															{ value: "", label: "Choose a mentor" },
															...availableMentors.map((mentor) => ({
																value: mentor._id,
																label: `${mentor.fullName} · ${mentor.remainingCapacity} slots`,
															})),
														]}
														className="h-9"
													/>
													<Button
														variant="primary"
														size="md"
														disabled={
															!selectedMentorId || assignMentor.isPending
														}
														onClick={() =>
															assignMentor.mutate(
																{
																	token,
																	requestId: request._id,
																	mentorId: selectedMentorId as never,
																},
																{
																	onSuccess: () => setOpenRequestId(null),
																},
															)
														}
													>
														Confirm match
													</Button>
													<Button
														variant="ghost"
														size="md"
														disabled={declineRequest.isPending}
														onClick={() =>
															declineRequest.mutate(
																{
																	token,
																	requestId: request._id,
																	reason: "No mentor is free this term.",
																},
																{
																	onSuccess: () => setOpenRequestId(null),
																},
															)
														}
													>
														Decline
													</Button>
												</div>
											) : null}
										</li>
									);
								})}
							</ul>
						)}
					</PanelBody>
				</Panel>

				<div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
					<Panel>
						<PanelHeader
							title="Mentor directory"
							description={`${mentors.length} mentors on the roster`}
						/>
						<PanelBody className="pt-1">
							{mentors.length === 0 ? (
								<EmptyState
									title="No mentors yet"
									description="Add mentor profiles to start matching."
								/>
							) : (
								<ul className="divide-y divide-border">
									{mentors.map((mentor) => {
										const used = mentor.capacity
											? Math.min(
													100,
													(mentor.activePairings / mentor.capacity) * 100,
												)
											: 0;
										return (
											<li
												key={mentor._id}
												className="flex flex-wrap items-start gap-3 py-3"
											>
												<Avatar name={mentor.fullName} size={36} />
												<div className="min-w-0 flex-1">
													<div className="flex flex-wrap items-center gap-2">
														<span className="text-sm font-medium text-ink">
															{mentor.fullName}
														</span>
														<Badge tone={MENTOR_TONE[mentor.status]}>
															{MENTOR_STATUS_LABELS[mentor.status]}
														</Badge>
													</div>
													<p className="mt-0.5 text-xs text-muted">
														{mentor.role} · {mentor.department}
													</p>
													<div className="mt-1.5 flex flex-wrap gap-1">
														{mentor.expertise.map((skill) => (
															<Badge key={skill} tone="outline">
																{skill}
															</Badge>
														))}
													</div>
												</div>
												<div className="flex w-32 flex-col items-end gap-1.5">
													<span className="numeric text-xs text-ink-soft">
														{mentor.activePairings} / {mentor.capacity}
													</span>
													<div className="h-1.5 w-full overflow-hidden rounded-full bg-panel-muted">
														<span
															className="block h-full rounded-full bg-accent"
															style={{ width: `${used}%` }}
														/>
													</div>
													<span className="text-[11px] text-faint">
														{mentor.remainingCapacity} slots left
													</span>
												</div>
											</li>
										);
									})}
								</ul>
							)}
						</PanelBody>
					</Panel>

					<Panel>
						<PanelHeader
							title="Active pairings"
							description={`${assignmentRows.length} students in mentorship`}
						/>
						<PanelBody className="pt-1">
							{assignmentRows.length === 0 ? (
								<EmptyState
									title="No active pairings"
									description="Match an open request to start a mentorship."
								/>
							) : (
								<ul className="divide-y divide-border">
									{assignmentRows.map((assignment) => (
										<li
											key={assignment._id}
											className="flex flex-wrap items-start gap-3 py-3"
										>
											<div className="flex min-w-0 flex-1 items-start gap-3">
												<Avatar name={assignment.studentName} size={36} />
												<div className="min-w-0 flex-1">
													<div className="flex flex-wrap items-center gap-2">
														<span className="text-sm font-medium text-ink">
															{assignment.studentName}
														</span>
														<Badge tone="outline">
															{assignment.studentNumber}
														</Badge>
													</div>
													<p className="mt-0.5 text-xs text-muted">
														Mentor: {assignment.mentorName} ·{" "}
														{assignment.mentorDepartment}
													</p>
													<p className="mt-0.5 text-xs text-ink-soft">
														{assignment.focus}
													</p>
													<p className="mt-0.5 text-[11px] text-faint">
														{assignment.sessions} sessions · paired{" "}
														{relativeTime(assignment.requestedAt)}
													</p>
												</div>
											</div>
											<div className="flex flex-wrap items-center justify-end gap-1.5">
												<Button
													disabled={logSession.isPending}
													onClick={() =>
														logSession.mutate({
															token,
															assignmentId: assignment._id,
														})
													}
												>
													Record a session
												</Button>
												<Button
													disabled={setAssignmentStatus.isPending}
													onClick={() =>
														setAssignmentStatus.mutate({
															token,
															assignmentId: assignment._id,
															status: "completed",
														})
													}
												>
													Mark completed
												</Button>
											</div>
										</li>
									))}
								</ul>
							)}
						</PanelBody>
					</Panel>
				</div>
			</PageBody>
		</>
	);
}
