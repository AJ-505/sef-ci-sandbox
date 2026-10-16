import { useConvexAction } from "@convex-dev/react-query";
import { ArrowClockwise, ArrowRight, Sparkle } from "@phosphor-icons/react";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { DomainLegend, SignalTrendChart } from "@/design-system/charts";
import { MetricCard } from "@/design-system/metrics";
import {
	Button,
	EmptyState,
	Panel,
	PanelBody,
	PanelHeader,
} from "@/design-system/ui";
import {
	DESK_LABELS,
	type Issue,
	IssueLine,
	isLate,
	minuteNow,
} from "@/issues/parts";
import { errorText } from "@/lib/errors";
import { formatNumber } from "@/lib/format";
import { api, convexQuery } from "@/lib/queries";
import { firstName, type Staff, useViewer } from "@/lib/viewer";
import { PageBody, PageHeader } from "@/shell/AppShell";

const WEEK = 7 * 86_400_000;
const LIST_SIZE = 6;

function isMine(issue: Issue, viewer: Staff) {
	return viewer.layer === "officer"
		? issue.staffId === viewer._id
		: issue.layer === viewer.layer;
}

export function OverviewPage() {
	const { viewer } = useViewer();
	const { data: open } = useSuspenseQuery(convexQuery(api.issues.open, {}));
	const { data: solved } = useSuspenseQuery(
		convexQuery(api.issues.recentlyResolved, {}),
	);
	const now = minuteNow();

	const mine = open.filter((issue) => isMine(issue, viewer));
	const late = open.filter((issue) => isLate(issue, now));
	const withVc = open.filter((issue) => issue.layer === "vc");
	const solvedThisWeek = solved.filter(
		(issue) => issue.resolvedAt && issue.resolvedAt > now - WEEK,
	);

	return (
		<>
			<PageHeader
				title={`Welcome, ${firstName(viewer.fullName)}`}
				description={`${viewer.title}. Here is what needs attention today.`}
				actions={
					<Link to="/issues" search={{ view: "mine" }}>
						<Button variant="primary" size="md">
							Open my issues
							<ArrowRight size={15} weight="bold" />
						</Button>
					</Link>
				}
			/>
			<PageBody className="flex flex-col gap-5">
				<DailyBrief />

				<div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
					<Tile
						view="mine"
						label={
							viewer.layer === "officer" ? "Waiting for you" : "At your office"
						}
						value={mine.length}
						caption="Open issues you hold"
						tone="accent"
					/>
					<Tile
						view="late"
						label="Late"
						value={late.length}
						caption="Past the date they were due"
						tone={late.length > 0 ? "danger" : "default"}
					/>
					<Tile
						view="vc"
						label="Waiting for a top decision"
						value={withVc.length}
						caption="With the Vice-Chancellor's office"
						tone={withVc.length > 0 ? "warn" : "default"}
					/>
					<Tile
						view="solved"
						label="Solved this week"
						value={solvedThisWeek.length}
						caption="Closed in the last 7 days"
					/>
				</div>

				<div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
					<Panel className="xl:col-span-2">
						<PanelHeader
							title={
								viewer.layer === "officer" ? "Your list" : "At your office"
							}
							description="Most serious first. Open one to act on it."
							action={
								<Link
									to="/issues"
									search={{ view: "mine" }}
									className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
								>
									See all {mine.length}
									<ArrowRight size={13} weight="bold" />
								</Link>
							}
						/>
						<PanelBody>
							{mine.length === 0 ? (
								<EmptyState
									title="All clear"
									description="Nothing is waiting for you right now."
								/>
							) : (
								<ul className="flex flex-col">
									{mine.slice(0, LIST_SIZE).map((issue) => (
										<li key={issue._id}>
											<IssueLine issue={issue} now={now} />
										</li>
									))}
								</ul>
							)}
						</PanelBody>
					</Panel>
					<WhereIssuesAre open={open} />
				</div>

				<RaisedLately />
			</PageBody>
		</>
	);
}

function Tile({
	view,
	label,
	value,
	caption,
	tone,
}: {
	view: "mine" | "late" | "vc" | "solved";
	label: string;
	value: number;
	caption: string;
	tone?: "default" | "accent" | "warn" | "danger";
}) {
	return (
		<Link
			to="/issues"
			search={{ view }}
			className="rounded-panel transition-transform hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-accent"
		>
			<MetricCard
				label={label}
				value={formatNumber(value)}
				caption={caption}
				tone={tone}
			/>
		</Link>
	);
}

function DailyBrief() {
	const write = useConvexAction(api.ai.digest);
	const brief = useQuery({
		queryKey: ["daily-brief"],
		queryFn: () => write({}),
		staleTime: Number.POSITIVE_INFINITY,
		retry: false,
	});

	return (
		<Panel className="border-accent/30 bg-accent-soft/40">
			<PanelHeader
				title="Today's brief"
				description="Written for you from today's numbers. Check the details before you act."
				action={
					<Button
						variant="ghost"
						onClick={() => brief.refetch()}
						disabled={brief.isFetching}
						aria-label="Write the brief again"
					>
						<ArrowClockwise size={14} />
						{brief.isFetching ? "Writing" : "Write again"}
					</Button>
				}
			/>
			<PanelBody>
				{brief.isFetching ? (
					<div className="flex flex-col gap-2" aria-live="polite">
						<div className="h-3 w-full animate-pulse rounded bg-panel-muted" />
						<div className="h-3 w-11/12 animate-pulse rounded bg-panel-muted" />
						<div className="h-3 w-3/4 animate-pulse rounded bg-panel-muted" />
					</div>
				) : brief.error ? (
					<p className="text-sm text-risk-critical">{errorText(brief.error)}</p>
				) : (
					<p className="flex max-w-4xl gap-2 text-[15px] leading-relaxed text-ink">
						<Sparkle
							size={16}
							weight="fill"
							className="mt-1 shrink-0 text-accent"
						/>
						{brief.data?.text}
					</p>
				)}
			</PanelBody>
		</Panel>
	);
}

function WhereIssuesAre({ open }: { open: Array<Issue> }) {
	const desks = (["vc", "director", "officer"] as const).map((layer) => {
		const here = open.filter((issue) => issue.layer === layer);
		return {
			layer,
			count: here.length,
			unnamed: here.filter((issue) => !issue.staffId).length,
		};
	});
	const most = Math.max(1, ...desks.map((desk) => desk.count));

	return (
		<Panel>
			<PanelHeader
				title="Where issues are now"
				description="Issues move up when an office cannot solve them."
			/>
			<PanelBody>
				<ul className="flex flex-col gap-4">
					{desks.map((desk) => (
						<li key={desk.layer}>
							<Link
								to="/issues"
								search={{ view: desk.layer }}
								className="group block"
							>
								<div className="flex items-baseline justify-between gap-2">
									<span className="text-sm text-ink group-hover:text-accent">
										{DESK_LABELS[desk.layer]}
									</span>
									<span className="numeric text-lg font-semibold text-ink">
										{desk.count}
									</span>
								</div>
								<div className="mt-1 h-2 rounded-full bg-panel-muted">
									<div
										className="h-2 rounded-full bg-accent"
										style={{ width: `${(desk.count / most) * 100}%` }}
									/>
								</div>
								{desk.layer === "director" && desk.unnamed > 0 ? (
									<p className="mt-1 text-xs text-muted">
										{desk.unnamed} with nobody named yet
									</p>
								) : null}
							</Link>
						</li>
					))}
				</ul>
				<Link
					to="/assignment"
					className="mt-5 inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
				>
					Assign waiting issues
					<ArrowRight size={13} weight="bold" />
				</Link>
			</PanelBody>
		</Panel>
	);
}

function RaisedLately() {
	const { data: trend } = useSuspenseQuery(
		convexQuery(api.analytics.signalTrend, { months: 6 }),
	);

	return (
		<Panel>
			<PanelHeader
				title="What students raised lately"
				description="Everything recorded from forms, visits, emails and staff notes, by area, over six months."
				action={
					<Link
						to="/analytics"
						className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
					>
						See trends
						<ArrowRight size={13} weight="bold" />
					</Link>
				}
			/>
			<PanelBody>
				<SignalTrendChart data={trend} />
				<div className="mt-3 border-t border-border pt-3">
					<DomainLegend />
				</div>
			</PanelBody>
		</Panel>
	);
}
