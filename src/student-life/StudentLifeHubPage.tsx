import {
	CLUB_CATEGORIES,
	CLUB_CATEGORY_LABELS,
	COUNCIL_POSITION_LABELS,
	ELECTION_STATUS_LABELS,
	EVENT_TYPE_LABELS,
	HUB_DESCRIPTIONS,
} from "@convex/constants";
import { useConvexMutation } from "@convex-dev/react-query";
import {
	CalendarDots,
	EnvelopeSimple,
	MapPin,
	Users,
} from "@phosphor-icons/react";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Suspense, useState } from "react";
import { MetricCard } from "@/design-system/metrics";
import {
	Avatar,
	Badge,
	cx,
	EmptyState,
	Panel,
	PanelBody,
	PanelHeader,
	Select,
	Skeleton,
} from "@/design-system/ui";
import {
	formatCompact,
	formatNumber,
	formatPercent,
	formatShortDate,
} from "@/lib/format";
import { api, convexQuery } from "@/lib/queries";
import { PageBody, PageHeader } from "@/shell/AppShell";

const ANY = "all";

const DETAIL_SKELETON_ROWS = ["one", "two", "three", "four"];
const CLUB_SKELETON_CARDS = ["one", "two", "three", "four", "five", "six"];

const statusOptions = Object.entries(ELECTION_STATUS_LABELS).map(
	([value, label]) => ({ value, label }),
);

interface ElectionSummary {
	_id: string;
	title: string;
	academicYear: string;
	status: string;
	eligibleVoters: number;
	ballotsCast: number;
	votingOpensAt: number;
	candidateCount: number;
	inProgress: boolean;
}

interface CandidateRow {
	_id: string;
	studentId: string;
	position: string;
	votes: number;
	approved: boolean;
	studentName: string;
	studentNumber: string;
}

interface ClubSummary {
	_id: string;
	name: string;
	category: string;
	email: string;
	description: string;
	memberCount: number;
}

interface EventSummary {
	_id: string;
	title: string;
	type: string;
	host: string;
	location: string;
	startsAt: number;
	capacity: number;
	registered: number;
	fillRate: number;
}

export function StudentLifeHubPage() {
	const { data: summary } = useSuspenseQuery(
		convexQuery(api.studentLife.hubSummary, {}),
	);
	const { data: elections } = useSuspenseQuery(
		convexQuery(api.studentLife.elections, {}),
	);
	const { data: events } = useSuspenseQuery(
		convexQuery(api.studentLife.events, {}),
	);
	const { mutate: setStatus } = useMutation({
		mutationFn: useConvexMutation(api.studentLife.setElectionStatus),
	});
	const [selectedId, setSelectedId] = useState<string | null>(null);
	const [category, setCategory] = useState(ANY);

	const activeId = selectedId ?? elections[0]?._id ?? null;
	const categoryOptions = [
		{ value: ANY, label: "All categories" },
		...CLUB_CATEGORIES.map((value) => ({
			value,
			label: CLUB_CATEGORY_LABELS[value],
		})),
	];

	return (
		<>
			<PageHeader
				title="Student Life and Council"
				description={HUB_DESCRIPTIONS.student_life}
			/>
			<PageBody className="flex flex-col gap-5">
				<div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
					<MetricCard
						label="Clubs"
						value={formatNumber(summary.clubs)}
						caption="Approved bodies"
					/>
					<MetricCard
						label="Active clubs"
						value={formatNumber(summary.activeClubs)}
						caption="Currently running"
					/>
					<MetricCard
						label="Club members"
						value={formatCompact(summary.clubMembers)}
						caption="Across every club"
					/>
					<MetricCard
						label="Upcoming events"
						value={formatNumber(summary.upcomingEvents)}
						caption="Still to come"
					/>
					<MetricCard
						label="Registrations"
						value={formatCompact(summary.totalRegistrations)}
						caption="Event sign-ups"
					/>
					<MetricCard
						label="Elections in progress"
						value={formatNumber(summary.electionsInProgress)}
						caption="Live contests"
						tone={summary.electionsInProgress > 0 ? "accent" : "default"}
					/>
				</div>

				<Panel>
					<PanelHeader
						title="Council elections"
						description="Track each contest, set its stage and review the candidates."
					/>
					<PanelBody className="pt-1">
						{elections.length === 0 ? (
							<EmptyState
								title="No elections scheduled"
								description="Council contests appear here once they are created."
							/>
						) : (
							<ul className="flex flex-col gap-2.5">
								{elections.map((election: ElectionSummary) => (
									<ElectionRow
										key={election._id}
										election={election}
										active={election._id === activeId}
										onSelect={setSelectedId}
										onStatusChange={(status) =>
											setStatus({
												electionId: election._id as never,
												status: status as never,
											})
										}
									/>
								))}
							</ul>
						)}
					</PanelBody>
				</Panel>

				{activeId ? (
					<Suspense fallback={<DetailSkeleton />}>
						<ElectionDetailPanel electionId={activeId} />
					</Suspense>
				) : null}

				<Panel>
					<PanelHeader
						title="Student clubs"
						description="Every approved club, ranked by membership."
						action={
							<Select
								ariaLabel="Filter clubs by category"
								value={category}
								onChange={setCategory}
								options={categoryOptions}
							/>
						}
					/>
					<PanelBody className="pt-1">
						<Suspense fallback={<ClubsSkeleton />}>
							<ClubList category={category} />
						</Suspense>
					</PanelBody>
				</Panel>

				<Panel>
					<PanelHeader
						title="Campus events"
						description={`${events.length} on the calendar, soonest first.`}
					/>
					<PanelBody className="pt-1">
						{events.length === 0 ? (
							<EmptyState
								title="No events scheduled"
								description="Plan a campus event to see it listed here."
							/>
						) : (
							<EventList events={events} />
						)}
					</PanelBody>
				</Panel>
			</PageBody>
		</>
	);
}

function ElectionRow({
	election,
	active,
	onSelect,
	onStatusChange,
}: {
	election: ElectionSummary;
	active: boolean;
	onSelect: (id: string) => void;
	onStatusChange: (status: string) => void;
}) {
	const turnout = election.eligibleVoters
		? election.ballotsCast / election.eligibleVoters
		: 0;

	return (
		<li>
			<div
				className={cx(
					"rounded-md border p-3 transition-colors",
					active
						? "border-accent bg-accent-soft/50"
						: "border-border hover:border-border-strong",
				)}
			>
				<div className="flex flex-wrap items-start justify-between gap-3">
					<button
						type="button"
						onClick={() => onSelect(election._id)}
						className="min-w-0 text-left"
					>
						<p className="text-sm font-medium text-ink">{election.title}</p>
						<p className="text-xs text-muted">
							{election.academicYear} · voting opens{" "}
							{formatShortDate(election.votingOpensAt)}
						</p>
					</button>
					<div className="flex items-center gap-2">
						<Badge tone={election.inProgress ? "accent" : "neutral"}>
							{ELECTION_STATUS_LABELS[election.status as never]}
						</Badge>
						<Select
							ariaLabel={`Status for ${election.title}`}
							value={election.status}
							onChange={onStatusChange}
							options={statusOptions}
						/>
					</div>
				</div>
				<div className="mt-2.5 flex items-center gap-3">
					<div className="h-2 flex-1 overflow-hidden rounded-full bg-panel-muted">
						<span
							className="block h-full rounded-full bg-accent"
							style={{ width: `${Math.min(100, turnout * 100)}%` }}
						/>
					</div>
					<span className="numeric text-[11px] text-muted">
						{formatPercent(turnout)} turnout · {election.ballotsCast}/
						{election.eligibleVoters}
					</span>
					<span className="text-[11px] text-faint">
						{election.candidateCount} candidates
					</span>
				</div>
			</div>
		</li>
	);
}

function ElectionDetailPanel({ electionId }: { electionId: string }) {
	const { data: detail } = useSuspenseQuery(
		convexQuery(api.studentLife.electionDetail, {
			electionId: electionId as never,
		}),
	);
	const { mutate: approve, isPending } = useMutation({
		mutationFn: useConvexMutation(api.studentLife.approveCandidate),
	});

	if (!detail) {
		return (
			<Panel>
				<PanelBody className="pt-4">
					<EmptyState
						title="Election unavailable"
						description="This contest may have been removed."
					/>
				</PanelBody>
			</Panel>
		);
	}

	const candidates = (detail.candidates ?? []) as CandidateRow[];

	return (
		<Panel>
			<PanelHeader
				title={`${detail.election.title} · candidates`}
				description={`${formatPercent(detail.turnout)} turnout · ${candidates.length} candidates`}
			/>
			<PanelBody className="pt-1">
				{candidates.length === 0 ? (
					<EmptyState
						title="No candidates registered"
						description="Candidates appear once nominations close."
					/>
				) : (
					<div className="overflow-x-auto">
						<table className="w-full min-w-[620px] border-collapse text-sm">
							<thead>
								<tr className="border-b border-border text-left text-[11px] tracking-wide text-muted uppercase">
									<th className="px-3 py-2 font-medium">Position</th>
									<th className="px-3 py-2 font-medium">Candidate</th>
									<th className="px-3 py-2 text-right font-medium">Votes</th>
									<th className="px-3 py-2 text-right font-medium">Approved</th>
								</tr>
							</thead>
							<tbody>
								{candidates.map((candidate) => (
									<tr
										key={candidate._id}
										className="border-b border-border last:border-0 hover:bg-panel-muted"
									>
										<td className="px-3 py-2.5 text-ink-soft">
											{COUNCIL_POSITION_LABELS[candidate.position as never]}
										</td>
										<td className="px-3 py-2.5">
											<Link
												to="/students/$studentId"
												params={{ studentId: candidate.studentId }}
												className="flex items-center gap-2.5"
											>
												<Avatar name={candidate.studentName} size={28} />
												<span className="flex flex-col">
													<span className="font-medium text-ink">
														{candidate.studentName}
													</span>
													<span className="numeric text-[11px] text-muted">
														{candidate.studentNumber}
													</span>
												</span>
											</Link>
										</td>
										<td className="numeric px-3 py-2.5 text-right text-ink-soft">
											{formatNumber(candidate.votes)}
										</td>
										<td className="px-3 py-2.5 text-right">
											<button
												type="button"
												disabled={isPending}
												onClick={() =>
													approve({
														candidateId: candidate._id as never,
														approved: !candidate.approved,
													})
												}
												aria-pressed={candidate.approved}
												className="inline-flex cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
											>
												<Badge tone={candidate.approved ? "accent" : "neutral"}>
													{candidate.approved ? "Approved" : "Approve"}
												</Badge>
											</button>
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

function ClubList({ category }: { category: string }) {
	const { data: clubs } = useSuspenseQuery(
		convexQuery(api.studentLife.clubs, {
			category: category === ANY ? undefined : (category as never),
		}),
	);

	if (clubs.length === 0) {
		return (
			<EmptyState
				title="No clubs in this category"
				description="Choose another category to see more."
			/>
		);
	}

	return (
		<div className="grid grid-cols-1 items-start gap-3 pt-1 sm:grid-cols-2 xl:grid-cols-3">
			{clubs.map((club: ClubSummary) => (
				<div
					key={club._id}
					className="flex flex-col gap-2 rounded-md border border-border p-3"
				>
					<div className="flex items-start justify-between gap-2">
						<span className="text-sm font-medium text-ink">{club.name}</span>
						<Badge>{CLUB_CATEGORY_LABELS[club.category as never]}</Badge>
					</div>
					<p className="line-clamp-2 text-xs text-muted">{club.description}</p>
					<div className="mt-auto flex items-center justify-between gap-2 text-[11px] text-muted">
						<span className="inline-flex items-center gap-1.5">
							<Users size={13} />
							<span className="numeric">
								{formatNumber(club.memberCount)} members
							</span>
						</span>
						<a
							href={`mailto:${club.email}`}
							className="inline-flex min-w-0 items-center gap-1.5 text-accent hover:underline"
						>
							<EnvelopeSimple size={13} />
							<span className="truncate">{club.email}</span>
						</a>
					</div>
				</div>
			))}
		</div>
	);
}

function EventList({ events }: { events: EventSummary[] }) {
	return (
		<ul className="divide-y divide-border">
			{events.map((event) => (
				<li key={event._id} className="flex flex-wrap items-start gap-3 py-3">
					<span className="flex w-14 shrink-0 items-center gap-1.5 pt-0.5 text-[11px] font-medium text-muted">
						<CalendarDots size={13} />
						{formatShortDate(event.startsAt)}
					</span>
					<div className="min-w-0 flex-1">
						<div className="flex flex-wrap items-center gap-2">
							<span className="text-sm font-medium text-ink">
								{event.title}
							</span>
							<Badge>{EVENT_TYPE_LABELS[event.type as never]}</Badge>
						</div>
						<p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
							{event.host}
							<span className="inline-flex items-center gap-1">
								<MapPin size={12} />
								{event.location}
							</span>
						</p>
						<div className="mt-2 flex items-center gap-3">
							<div className="h-2 w-40 max-w-full overflow-hidden rounded-full bg-panel-muted">
								<span
									className="block h-full rounded-full bg-accent"
									style={{ width: `${Math.min(100, event.fillRate * 100)}%` }}
								/>
							</div>
							<span className="numeric text-[11px] text-muted">
								{formatNumber(event.registered)}/{formatNumber(event.capacity)}{" "}
								registered
							</span>
						</div>
					</div>
				</li>
			))}
		</ul>
	);
}

function DetailSkeleton() {
	return (
		<Panel>
			<PanelBody className="flex flex-col gap-2 pt-4">
				{DETAIL_SKELETON_ROWS.map((row) => (
					<Skeleton key={row} className="h-10 w-full" />
				))}
			</PanelBody>
		</Panel>
	);
}

function ClubsSkeleton() {
	return (
		<div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2 xl:grid-cols-3">
			{CLUB_SKELETON_CARDS.map((card) => (
				<Skeleton key={card} className="h-28 w-full" />
			))}
		</div>
	);
}
