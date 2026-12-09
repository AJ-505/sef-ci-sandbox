import { v } from "convex/values";
import { staffQuery } from "./access";
import type { Doc, Id } from "./_generated/dataModel";
import { clubCategory } from "./constants";
import { electionInProgress, electionPhase } from "./states";

/**
 * The phase of an election comes from its dates. Nothing stores it, so it
 * cannot be a day out of date.
 */
function electionView(election: Doc<"elections">, now: number) {
	const phase = electionPhase(election, now);
	return {
		_id: election._id,
		title: election.title,
		academicYear: election.academicYear,
		phase,
		inProgress: electionInProgress(phase),
		nominationsOpenAt: election.nominationsOpenAt,
		votingOpensAt: election.votingOpensAt,
		votingClosesAt: election.votingClosesAt,
		eligibleVoters: election.eligibleVoters,
		ballotsCast: election.ballotsCast,
	};
}

export const hubSummary = staffQuery({
	args: {},
	handler: async (ctx) => {
		const now = Date.now();
		const [clubs, elections, events] = await Promise.all([
			ctx.db.query("clubs").collect(),
			ctx.db.query("elections").collect(),
			ctx.db.query("studentEvents").collect(),
		]);
		return {
			clubs: clubs.length,
			activeClubs: clubs.filter((club) => club.active).length,
			clubMembers: clubs.reduce((sum, club) => sum + club.memberCount, 0),
			upcomingEvents: events.filter((event) => event.startsAt >= now).length,
			totalRegistrations: events.reduce(
				(sum, event) => sum + event.registered,
				0,
			),
			electionsInProgress: elections.filter((election) =>
				electionInProgress(electionPhase(election, now)),
			).length,
		};
	},
});

export const elections = staffQuery({
	args: {},
	handler: async (ctx) => {
		const now = Date.now();
		const rows = await ctx.db.query("elections").collect();
		const candidates = await ctx.db.query("candidates").collect();
		const countByElection = new Map<Id<"elections">, number>();
		for (const candidate of candidates) {
			countByElection.set(
				candidate.electionId,
				(countByElection.get(candidate.electionId) ?? 0) + 1,
			);
		}
		return rows
			.map((election) => ({
				...electionView(election, now),
				candidateCount: countByElection.get(election._id) ?? 0,
			}))
			.sort(
				(a, b) =>
					Number(b.inProgress) - Number(a.inProgress) ||
					b.votingOpensAt - a.votingOpensAt,
			);
	},
});

export const electionDetail = staffQuery({
	args: { electionId: v.id("elections") },
	handler: async (ctx, { electionId }) => {
		const election = await ctx.db.get(electionId);
		if (!election) return null;
		const candidates = await ctx.db
			.query("candidates")
			.withIndex("by_election", (q) => q.eq("electionId", electionId))
			.collect();
		const students = await Promise.all(
			candidates.map((candidate) => ctx.db.get(candidate.studentId)),
		);
		return {
			election: electionView(election, Date.now()),
			turnout:
				election.eligibleVoters === 0
					? 0
					: election.ballotsCast / election.eligibleVoters,
			candidates: candidates
				.map((candidate, index) => {
					const student = students[index];
					return {
						...candidate,
						studentName: student?.fullName ?? "Unknown",
						studentNumber: student?.studentNumber ?? "",
						avatarSeed: student?.avatarSeed ?? "",
					};
				})
				.sort((a, b) => b.votes - a.votes),
		};
	},
});

export const clubs = staffQuery({
	args: { category: v.optional(clubCategory) },
	handler: async (ctx, { category }) => {
		const rows = category
			? await ctx.db
					.query("clubs")
					.withIndex("by_category", (q) => q.eq("category", category))
					.collect()
			: await ctx.db.query("clubs").collect();
		return rows.sort((a, b) => b.memberCount - a.memberCount);
	},
});

export const events = staffQuery({
	args: {},
	handler: async (ctx) => {
		const rows = await ctx.db
			.query("studentEvents")
			.withIndex("by_starts_at")
			.collect();
		return rows
			.sort((a, b) => a.startsAt - b.startsAt)
			.map((event) => ({
				...event,
				fillRate: event.capacity === 0 ? 0 : event.registered / event.capacity,
			}));
	},
});
