import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import type { ElectionStatus } from "./constants";
import { clubCategory, electionStatus } from "./constants";

const IN_PROGRESS: ReadonlySet<ElectionStatus> = new Set([
	"nominations",
	"campaigning",
	"voting",
]);

export const hubSummary = query({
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
				IN_PROGRESS.has(election.status),
			).length,
		};
	},
});

export const elections = query({
	args: {},
	handler: async (ctx) => {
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
				...election,
				inProgress: IN_PROGRESS.has(election.status),
				candidateCount: countByElection.get(election._id) ?? 0,
			}))
			.sort(
				(a, b) =>
					Number(b.inProgress) - Number(a.inProgress) ||
					b.votingOpensAt - a.votingOpensAt,
			);
	},
});

export const electionDetail = query({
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
			election,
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

export const clubs = query({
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

export const events = query({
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

export const setElectionStatus = mutation({
	args: { electionId: v.id("elections"), status: electionStatus },
	handler: async (ctx, { electionId, status }) => {
		await ctx.db.patch(electionId, { status });
	},
});

export const approveCandidate = mutation({
	args: { candidateId: v.id("candidates"), approved: v.boolean() },
	handler: async (ctx, { candidateId, approved }) => {
		await ctx.db.patch(candidateId, { approved });
	},
});
