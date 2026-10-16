import type { Id } from "@convex/_generated/dataModel";
import {
	ALERT_STATUS_LABELS,
	RISK_LABELS,
	TOUCHPOINT_LABELS,
	UNIT_LABELS,
} from "@convex/constants";
import { useConvexAction, useConvexMutation } from "@convex-dev/react-query";
import { ArrowLeft, Sparkle } from "@phosphor-icons/react";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Link, useParams } from "@tanstack/react-router";
import { useState } from "react";
import {
	Badge,
	Button,
	cx,
	EmptyState,
	Panel,
	PanelBody,
	PanelHeader,
	RiskBadge,
	RiskDot,
	Select,
} from "@/design-system/ui";
import { errorText } from "@/lib/errors";
import { formatDate, relativeTime } from "@/lib/format";
import { api, convexQuery } from "@/lib/queries";
import { type Staff, useViewer } from "@/lib/viewer";
import { PageBody, PageHeader } from "@/shell/AppShell";
import {
	canAssignTo,
	canHandle,
	DESK_LABELS,
	DueText,
	holderText,
	type Issue,
	minuteNow,
	suggestedStaff,
} from "./parts";

type Detail = NonNullable<ReturnType<typeof useIssueDetail>["data"]>;

function useIssueDetail(alertId: Id<"alerts">) {
	return useSuspenseQuery(convexQuery(api.issues.detail, { alertId }));
}

export function IssueDetailPage() {
	const { alertId } = useParams({ from: "/issues/$alertId" });
	const { data } = useIssueDetail(alertId as Id<"alerts">);

	if (!data) {
		return (
			<PageBody>
				<EmptyState
					title="Issue not found"
					description="It may have been removed. Go back to the issue list."
				/>
			</PageBody>
		);
	}

	const { issue } = data;
	const now = minuteNow();

	return (
		<>
			<PageHeader
				title={issue.summary}
				description={`${issue.studentName} · ${issue.studentNumber} · raised ${formatDate(issue.createdAt)}`}
				actions={
					<Link to="/issues" search={{}}>
						<Button variant="outline" size="md">
							<ArrowLeft size={15} />
							All issues
						</Button>
					</Link>
				}
			/>
			<PageBody className="flex flex-col gap-5">
				<div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
					<Fact label="How serious">
						<RiskBadge level={issue.severity} />
					</Fact>
					<Fact label="Who has it">
						<span className="text-ink">{holderText(issue)}</span>
					</Fact>
					<Fact label="Status">
						<span className="text-ink">
							{ALERT_STATUS_LABELS[issue.status]}
						</span>
					</Fact>
					{issue.status === "resolved" ? null : (
						<Fact label="Due">
							<DueText dueAt={issue.dueAt} now={now} className="text-sm" />
						</Fact>
					)}
					<Fact label="Handled by">
						<span className="text-ink">{UNIT_LABELS[issue.unit]}</span>
					</Fact>
				</div>

				<div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
					<div className="flex flex-col gap-5 xl:col-span-2">
						<AiSummary alertId={issue._id} />
						<History history={data.history} />
						<Trail trail={data.trail} />
					</div>
					<div className="flex flex-col gap-5">
						<NextStep issue={issue} />
						<StudentCard issue={issue} student={data.student} />
					</div>
				</div>
			</PageBody>
		</>
	);
}

function Fact({
	label,
	children,
}: {
	label: string;
	children: React.ReactNode;
}) {
	return (
		<span className="inline-flex items-center gap-2">
			<span className="text-xs text-muted">{label}</span>
			{children}
		</span>
	);
}

function AiSummary({ alertId }: { alertId: Id<"alerts"> }) {
	const summary = useMutation({
		mutationFn: useConvexAction(api.ai.summarizeIssue),
	});

	return (
		<Panel>
			<PanelHeader
				title="Quick summary"
				description="A short read of this issue and a suggested next step, written for you."
				action={
					<Button
						variant={summary.data ? "ghost" : "primary"}
						onClick={() => summary.mutate({ alertId })}
						disabled={summary.isPending}
					>
						<Sparkle size={14} weight="fill" />
						{summary.isPending
							? "Writing"
							: summary.data
								? "Write again"
								: "Summarise"}
					</Button>
				}
			/>
			<PanelBody>
				{summary.isPending ? (
					<div className="flex flex-col gap-2" aria-live="polite">
						<div className="h-3 w-full animate-pulse rounded bg-panel-muted" />
						<div className="h-3 w-11/12 animate-pulse rounded bg-panel-muted" />
						<div className="h-3 w-2/3 animate-pulse rounded bg-panel-muted" />
					</div>
				) : summary.error ? (
					<p className="text-sm text-risk-critical">
						{errorText(summary.error)}
					</p>
				) : summary.data ? (
					<p className="text-sm leading-relaxed text-ink">
						{summary.data.text}
					</p>
				) : (
					<p className="text-sm text-muted">
						Press Summarise to read this issue in three sentences.
					</p>
				)}
			</PanelBody>
		</Panel>
	);
}

const EVENT_WORDS: Record<Detail["history"][number]["kind"], string> = {
	assigned: "Gave it to",
	started: "Started work",
	escalated: "Moved it up to",
	returned: "Sent it back with a decision to",
	resolved: "Marked it solved",
	note: "Added a note",
};

function History({ history }: { history: Detail["history"] }) {
	return (
		<Panel>
			<PanelHeader
				title="What staff have done"
				description="Every step on this issue, newest first."
			/>
			<PanelBody>
				{history.length === 0 ? (
					<p className="text-sm text-muted">
						Nobody has acted on this issue yet.
					</p>
				) : (
					<ol className="flex flex-col">
						{history.map((event, index) => (
							<li
								key={event._id}
								className="relative flex gap-3 pb-4 last:pb-0"
							>
								<span
									className={cx(
										"absolute top-4 left-[5px] w-px bg-border",
										index === history.length - 1 ? "hidden" : "bottom-0",
									)}
								/>
								<span className="mt-1.5 size-[11px] shrink-0 rounded-full border-2 border-accent bg-panel" />
								<div className="min-w-0">
									<p className="text-sm text-ink">
										<span className="font-medium">
											{event.actorName ?? "Someone"}
										</span>{" "}
										{EVENT_WORDS[event.kind].toLowerCase()}
										{event.staffName ? ` ${event.staffName}` : null}
										{!event.staffName &&
										event.layer &&
										(event.kind === "escalated" || event.kind === "returned")
											? ` the ${DESK_LABELS[event.layer]}`
											: null}
									</p>
									{event.note ? (
										<p className="mt-1 rounded-md bg-panel-muted px-3 py-2 text-sm text-ink-soft">
											{event.note}
										</p>
									) : null}
									<p className="mt-1 text-xs text-muted">
										{formatDate(event.at)} · {relativeTime(event.at)}
									</p>
								</div>
							</li>
						))}
					</ol>
				)}
			</PanelBody>
		</Panel>
	);
}

function Trail({ trail }: { trail: Detail["trail"] }) {
	return (
		<Panel>
			<PanelHeader
				title="Recent records about this student"
				description="What forms, visits, emails and staff notes said lately."
			/>
			<PanelBody>
				{trail.length === 0 ? (
					<p className="text-sm text-muted">Nothing else on record.</p>
				) : (
					<ul className="divide-y divide-border">
						{trail.map((entry) => (
							<li key={entry._id} className="flex gap-3 py-2.5">
								<RiskDot level={entry.severity} className="mt-1.5" />
								<div className="min-w-0 flex-1">
									<p className="text-sm text-ink">{entry.title}</p>
									<p className="text-xs text-muted">{entry.detail}</p>
								</div>
								<div className="shrink-0 text-right">
									<Badge>{TOUCHPOINT_LABELS[entry.source]}</Badge>
									<p className="mt-1 text-[11px] text-faint">
										{formatDate(entry.occurredAt)}
									</p>
								</div>
							</li>
						))}
					</ul>
				)}
			</PanelBody>
		</Panel>
	);
}

function StudentCard({
	issue,
	student,
}: {
	issue: Issue;
	student: Detail["student"];
}) {
	return (
		<Panel>
			<PanelHeader title="Student" />
			<PanelBody className="flex flex-col gap-2 text-sm">
				<p className="font-medium text-ink">{issue.studentName}</p>
				<p className="text-muted">
					{student.programme}, year {student.yearOfStudy}
				</p>
				<p className="text-muted">{student.school}</p>
				<p className="text-muted">Kind of issue: {RISK_LABELS[issue.type]}</p>
				<Link
					to="/students/$studentId"
					params={{ studentId: issue.studentId }}
					className="mt-1 text-xs font-medium text-accent hover:underline"
				>
					See full student record
				</Link>
			</PanelBody>
		</Panel>
	);
}

type Step = "assign" | "start" | "escalate" | "decide" | "resolve" | "note";

const STEP_LABELS: Record<Step, string> = {
	assign: "Assign",
	start: "Start work",
	escalate: "Move up",
	decide: "Send back with decision",
	resolve: "Mark solved",
	note: "Add a note",
};

function stepsFor(viewer: Staff, issue: Issue): Array<Step> {
	const steps: Array<Step> = [];
	if (viewer.layer !== "officer") steps.push("assign");
	if (issue.status !== "in_progress") steps.push("start");
	steps.push("resolve");
	if (issue.layer !== "vc") steps.push("escalate");
	if (viewer.layer === "vc" && issue.layer === "vc") steps.push("decide");
	steps.push("note");
	return steps;
}

function NextStep({ issue }: { issue: Issue }) {
	const { viewer } = useViewer();

	if (issue.status === "resolved") {
		return (
			<Panel>
				<PanelHeader title="Solved" />
				<PanelBody>
					<p className="text-sm text-muted">
						This issue is closed. The outcome is in the list of steps.
					</p>
				</PanelBody>
			</Panel>
		);
	}

	if (!canHandle(viewer, issue)) {
		return (
			<Panel>
				<PanelHeader title="What to do next" />
				<PanelBody>
					<p className="text-sm text-ink-soft">
						This issue is with {holderText(issue)}. You are signed in as{" "}
						{viewer.fullName}, so you can only read it.
					</p>
					<p className="mt-2 text-xs text-muted">
						To act on it, switch to the right person at the bottom of the menu.
					</p>
				</PanelBody>
			</Panel>
		);
	}

	return (
		<StepForm
			key={`${issue._id}-${issue.status}-${issue.layer}-${viewer._id}`}
			issue={issue}
			viewer={viewer}
		/>
	);
}

function StepForm({ issue, viewer }: { issue: Issue; viewer: Staff }) {
	const steps = stepsFor(viewer, issue);
	const [step, setStep] = useState<Step>(steps[0]);

	return (
		<Panel>
			<PanelHeader
				title="What to do next"
				description={`You are acting as ${viewer.fullName}.`}
			/>
			<PanelBody className="flex flex-col gap-4">
				<div className="flex flex-wrap gap-1.5">
					{steps.map((each) => (
						<Button
							key={each}
							variant={each === step ? "primary" : "outline"}
							onClick={() => setStep(each)}
						>
							{STEP_LABELS[each]}
						</Button>
					))}
				</div>
				{step === "assign" ? (
					<AssignForm issue={issue} viewer={viewer} />
				) : (
					<NoteForm key={step} issue={issue} viewer={viewer} step={step} />
				)}
			</PanelBody>
		</Panel>
	);
}

function AssignForm({ issue, viewer }: { issue: Issue; viewer: Staff }) {
	const { staff } = useViewer();
	const people = staff.filter((member) => canAssignTo(viewer, member));
	const [staffId, setStaffId] = useState<string>(
		suggestedStaff(issue, people)?._id ?? "",
	);
	const [note, setNote] = useState("");
	const assign = useMutation({
		mutationFn: useConvexMutation(api.issues.assign),
	});

	return (
		<form
			className="flex flex-col gap-3"
			onSubmit={(event) => {
				event.preventDefault();
				assign.mutate({
					alertId: issue._id,
					actorId: viewer._id as Id<"staff">,
					staffId: staffId as Id<"staff">,
					note,
				});
			}}
		>
			<Select
				value={staffId}
				onChange={setStaffId}
				ariaLabel="Give it to"
				className="h-9 w-full text-sm"
				options={people.map((member) => ({
					value: member._id,
					label: `${member.fullName}, ${member.unit ? UNIT_LABELS[member.unit] : member.title} (${member.openCount} open)`,
				}))}
			/>
			<NoteBox
				value={note}
				onChange={setNote}
				placeholder="Anything they should know (optional)"
			/>
			<Feedback error={assign.error} done={assign.isSuccess} />
			<Button
				type="submit"
				variant="primary"
				size="md"
				disabled={!staffId || assign.isPending}
			>
				{assign.isPending ? "Saving" : "Assign"}
			</Button>
		</form>
	);
}

const NOTE_PROMPTS: Record<
	Exclude<Step, "assign">,
	{ placeholder: string; required: boolean; button: string }
> = {
	start: { placeholder: "", required: false, button: "Start work now" },
	escalate: {
		placeholder: "Why does this need to go up? What decision is needed?",
		required: true,
		button: "Move up",
	},
	decide: {
		placeholder: "Write the decision for the director's office",
		required: true,
		button: "Send back",
	},
	resolve: {
		placeholder: "What was done to solve it?",
		required: true,
		button: "Mark solved",
	},
	note: { placeholder: "Write a note", required: true, button: "Save note" },
};

function NoteForm({
	issue,
	viewer,
	step,
}: {
	issue: Issue;
	viewer: Staff;
	step: Exclude<Step, "assign">;
}) {
	const [note, setNote] = useState("");
	const prompt = NOTE_PROMPTS[step];
	const run = useMutation({
		mutationFn: useStepMutation(step),
	});

	return (
		<form
			className="flex flex-col gap-3"
			onSubmit={(event) => {
				event.preventDefault();
				run.mutate({
					alertId: issue._id,
					actorId: viewer._id as Id<"staff">,
					note,
				});
			}}
		>
			{step === "escalate" ? (
				<p className="text-xs text-muted">
					This sends the issue to the{" "}
					{DESK_LABELS[issue.layer === "officer" ? "director" : "vc"]}.
				</p>
			) : null}
			{step === "start" ? (
				<p className="text-xs text-muted">
					This tells everyone you are working on it.
				</p>
			) : (
				<NoteBox
					value={note}
					onChange={setNote}
					placeholder={prompt.placeholder}
				/>
			)}
			<Feedback error={run.error} done={run.isSuccess} />
			<Button
				type="submit"
				variant="primary"
				size="md"
				disabled={run.isPending || (prompt.required && !note.trim())}
			>
				{run.isPending ? "Saving" : prompt.button}
			</Button>
		</form>
	);
}

function useStepMutation(step: Exclude<Step, "assign">) {
	const start = useConvexMutation(api.issues.start);
	const escalate = useConvexMutation(api.issues.escalate);
	const decide = useConvexMutation(api.issues.returnWithDecision);
	const resolve = useConvexMutation(api.issues.resolve);
	const note = useConvexMutation(api.issues.addNote);
	return (args: {
		alertId: Id<"alerts">;
		actorId: Id<"staff">;
		note: string;
	}) => {
		if (step === "start")
			return start({ alertId: args.alertId, actorId: args.actorId });
		if (step === "resolve")
			return resolve({
				alertId: args.alertId,
				actorId: args.actorId,
				outcome: args.note,
			});
		if (step === "escalate") return escalate(args);
		if (step === "decide") return decide(args);
		return note(args);
	};
}

function NoteBox({
	value,
	onChange,
	placeholder,
}: {
	value: string;
	onChange: (value: string) => void;
	placeholder: string;
}) {
	return (
		<textarea
			value={value}
			onChange={(event) => onChange(event.target.value)}
			placeholder={placeholder}
			aria-label={placeholder}
			rows={3}
			className="w-full resize-y rounded-md border border-border bg-panel px-3 py-2 text-sm text-ink placeholder:text-faint hover:border-border-strong focus:border-accent focus:outline-none"
		/>
	);
}

function Feedback({ error, done }: { error: Error | null; done: boolean }) {
	if (error)
		return <p className="text-sm text-risk-critical">{errorText(error)}</p>;
	if (done) return <p className="text-sm text-risk-low">Saved.</p>;
	return null;
}
