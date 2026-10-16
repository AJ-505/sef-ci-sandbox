import type { Severity } from "@convex/constants";
import { SEVERITIES, UNIT_LABELS } from "@convex/constants";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useDeferredValue, useState } from "react";
import {
	Avatar,
	cx,
	EmptyState,
	Panel,
	RiskBadge,
	Select,
} from "@/design-system/ui";
import { formatDate } from "@/lib/format";
import { api, convexQuery } from "@/lib/queries";
import { type Staff, useViewer } from "@/lib/viewer";
import { PageBody, PageHeader } from "@/shell/AppShell";
import {
	DESK_LABELS,
	DueText,
	holderText,
	type Issue,
	isLate,
	minuteNow,
	SEVERITY_WORDS,
} from "./parts";

const VIEWS = [
	"mine",
	"all",
	"late",
	"vc",
	"director",
	"officer",
	"solved",
] as const;
type View = (typeof VIEWS)[number];
type Level = Severity | "all";

export type IssueSearch = { view?: View; level?: Level };

export function parseIssueSearch(search: Record<string, unknown>): IssueSearch {
	const view = VIEWS.find((each) => each === search.view);
	const level = [...SEVERITIES, "all"].find((each) => each === search.level) as
		| Level
		| undefined;
	return { view, level };
}

function viewLabel(view: View, viewer: Staff) {
	if (view === "mine")
		return viewer.layer === "officer" ? "My issues" : "My office";
	if (view === "all") return "All open";
	if (view === "late") return "Late";
	if (view === "solved") return "Solved";
	return DESK_LABELS[view];
}

function matches(issue: Issue, view: View, viewer: Staff, now: number) {
	if (view === "mine")
		return viewer.layer === "officer"
			? issue.staffId === viewer._id
			: issue.layer === viewer.layer;
	if (view === "late") return isLate(issue, now);
	if (view === "vc" || view === "director" || view === "officer")
		return issue.layer === view;
	return true;
}

export function IssuesPage() {
	const { view = "mine", level = "all" } = useSearch({ from: "/issues/" });
	const navigate = useNavigate();
	const { viewer } = useViewer();
	const [text, setText] = useState("");
	const query = useDeferredValue(text.trim().toLowerCase());
	const now = minuteNow();

	const { data: open } = useSuspenseQuery(convexQuery(api.issues.open, {}));
	const { data: solved } = useSuspenseQuery(
		convexQuery(api.issues.recentlyResolved, {}),
	);

	const pool = view === "solved" ? solved : open;
	const rows = pool.filter(
		(issue) =>
			matches(issue, view, viewer, now) &&
			(level === "all" || issue.severity === level) &&
			(!query ||
				issue.studentName.toLowerCase().includes(query) ||
				issue.summary.toLowerCase().includes(query) ||
				issue.studentNumber.toLowerCase().includes(query)),
	);
	const counts = Object.fromEntries(
		VIEWS.map((each) => [
			each,
			each === "solved"
				? solved.length
				: open.filter((issue) => matches(issue, each, viewer, now)).length,
		]),
	) as Record<View, number>;

	const setSearch = (next: IssueSearch) =>
		navigate({ to: "/issues", search: { view, level, ...next } });

	return (
		<>
			<PageHeader
				title="Issues"
				description="Everything students have raised that needs action. Open one to assign it, move it up, or close it."
			/>
			<PageBody className="flex flex-col gap-4">
				<div className="flex flex-wrap gap-1.5" role="tablist">
					{VIEWS.map((each) => (
						<button
							key={each}
							type="button"
							role="tab"
							aria-selected={view === each}
							onClick={() => setSearch({ view: each })}
							className={cx(
								"inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors",
								view === each
									? "border-transparent bg-accent text-accent-ink"
									: "border-border bg-panel text-ink-soft hover:border-border-strong hover:text-ink",
							)}
						>
							{viewLabel(each, viewer)}
							<span
								className={cx(
									"numeric rounded px-1 text-[11px]",
									view === each ? "bg-white/20" : "bg-panel-muted text-muted",
								)}
							>
								{counts[each]}
							</span>
						</button>
					))}
				</div>

				<div className="flex flex-wrap items-center gap-2">
					<label className="relative min-w-60 flex-1">
						<span className="sr-only">Search issues</span>
						<MagnifyingGlass
							size={15}
							className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-faint"
						/>
						<input
							value={text}
							onChange={(event) => setText(event.target.value)}
							placeholder="Search by student name, number or issue"
							className="h-8 w-full rounded-md border border-border bg-panel pr-3 pl-8 text-xs text-ink placeholder:text-faint hover:border-border-strong focus:border-accent focus:outline-none"
						/>
					</label>
					<Select
						value={level}
						onChange={(value) => setSearch({ level: value as Level })}
						ariaLabel="How serious"
						options={[
							{ value: "all", label: "Any level" },
							...SEVERITIES.map((each) => ({
								value: each,
								label: SEVERITY_WORDS[each],
							})),
						]}
					/>
				</div>

				{rows.length === 0 ? (
					<EmptyState
						title="Nothing here"
						description={
							query || level !== "all"
								? "No issue matches this search. Clear the search or pick another level."
								: "There are no issues in this list right now."
						}
					/>
				) : (
					<IssueTable rows={rows} now={now} solved={view === "solved"} />
				)}
			</PageBody>
		</>
	);
}

function IssueTable({
	rows,
	now,
	solved,
}: {
	rows: Array<Issue>;
	now: number;
	solved: boolean;
}) {
	return (
		<Panel className="overflow-x-auto">
			<table className="w-full min-w-[760px] text-left text-sm">
				<thead>
					<tr className="border-b border-border text-[11px] tracking-wide text-muted uppercase">
						<th className="px-5 py-2.5 font-medium">Issue</th>
						<th className="py-2.5 pr-4 font-medium">How serious</th>
						<th className="py-2.5 pr-4 font-medium">Who has it</th>
						<th className="py-2.5 pr-5 font-medium">
							{solved ? "Solved" : "Due"}
						</th>
					</tr>
				</thead>
				<tbody className="divide-y divide-border">
					{rows.map((issue) => (
						<tr key={issue._id} className="group hover:bg-panel-muted">
							<td className="px-5 py-3">
								<Link
									to="/issues/$alertId"
									params={{ alertId: issue._id }}
									className="flex items-center gap-3"
								>
									<Avatar name={issue.studentName} size={30} />
									<span className="min-w-0">
										<span className="block font-medium text-ink group-hover:text-accent">
											{issue.summary}
										</span>
										<span className="block text-xs text-muted">
											{issue.studentName} · {issue.studentNumber} ·{" "}
											{UNIT_LABELS[issue.unit]}
										</span>
									</span>
								</Link>
							</td>
							<td className="py-3 pr-4">
								<RiskBadge level={issue.severity} />
							</td>
							<td className="py-3 pr-4 text-xs text-ink-soft">
								{holderText(issue)}
							</td>
							<td className="py-3 pr-5">
								{solved && issue.resolvedAt ? (
									<span className="text-xs text-muted">
										{formatDate(issue.resolvedAt)}
									</span>
								) : (
									<DueText dueAt={issue.dueAt} now={now} />
								)}
							</td>
						</tr>
					))}
				</tbody>
			</table>
		</Panel>
	);
}
