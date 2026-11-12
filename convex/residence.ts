import { v } from "convex/values";
import { ConvexError } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import { audit, requireActor, requireUnitOrOffice } from "./auth";
import { housingIssueStatus, housingIssueType, severity } from "./constants";
import { canMoveHousingIssue } from "./states";

const RESIDENT_LIMIT = 200;
const ISSUE_LIMIT = 200;

export const hubSummary = query({
	args: {},
	handler: async (ctx) => {
		const hostels = await ctx.db.query("hostels").collect();
		const residents = await ctx.db
			.query("residenceAssignments")
			.withIndex("by_active", (q) => q.eq("active", true))
			.collect();
		const issues = await ctx.db.query("housingIssues").collect();

		const totalCapacity = hostels.reduce(
			(sum, hostel) => sum + hostel.capacity,
			0,
		);
		const openIssues = issues.filter((issue) => issue.status !== "resolved");
		const criticalIssues = openIssues.filter(
			(issue) => issue.severity === "critical",
		);

		return {
			residents: residents.length,
			hostels: hostels.length,
			occupancyRate:
				totalCapacity === 0 ? 0 : residents.length / totalCapacity,
			openIssues: openIssues.length,
			criticalIssues: criticalIssues.length,
		};
	},
});

export const hostels = query({
	args: {},
	handler: async (ctx) => {
		const hostels = await ctx.db.query("hostels").collect();
		const residents = await ctx.db
			.query("residenceAssignments")
			.withIndex("by_active", (q) => q.eq("active", true))
			.collect();
		const issues = await ctx.db.query("housingIssues").collect();

		const occupantsByHostel = new Map<Id<"hostels">, number>();
		for (const assignment of residents) {
			occupantsByHostel.set(
				assignment.hostelId,
				(occupantsByHostel.get(assignment.hostelId) ?? 0) + 1,
			);
		}

		const openIssuesByHostel = new Map<Id<"hostels">, number>();
		for (const issue of issues) {
			if (issue.status === "resolved") continue;
			openIssuesByHostel.set(
				issue.hostelId,
				(openIssuesByHostel.get(issue.hostelId) ?? 0) + 1,
			);
		}

		return hostels
			.map((hostel) => {
				const occupants = occupantsByHostel.get(hostel._id) ?? 0;
				return {
					_id: hostel._id,
					name: hostel.name,
					gender: hostel.gender,
					capacity: hostel.capacity,
					location: hostel.location,
					amenities: hostel.amenities,
					occupants,
					occupancy: hostel.capacity === 0 ? 0 : occupants / hostel.capacity,
					openIssues: openIssuesByHostel.get(hostel._id) ?? 0,
				};
			})
			.sort((a, b) => b.occupancy - a.occupancy);
	},
});

export const residents = query({
	args: {},
	handler: async (ctx) => {
		const assignments = await ctx.db
			.query("residenceAssignments")
			.withIndex("by_active", (q) => q.eq("active", true))
			.collect();

		const students = new Map<Id<"students">, Doc<"students">>();
		const hostels = new Map<Id<"hostels">, Doc<"hostels">>();
		for (const assignment of assignments) {
			if (!students.has(assignment.studentId)) {
				const student = await ctx.db.get(assignment.studentId);
				if (student) students.set(assignment.studentId, student);
			}
			if (!hostels.has(assignment.hostelId)) {
				const hostel = await ctx.db.get(assignment.hostelId);
				if (hostel) hostels.set(assignment.hostelId, hostel);
			}
		}

		return assignments
			.map((assignment) => {
				const student = students.get(assignment.studentId);
				const hostel = hostels.get(assignment.hostelId);
				return {
					_id: assignment._id,
					studentId: assignment.studentId,
					studentName: student?.fullName ?? "Unknown",
					studentNumber: student?.studentNumber ?? "",
					programme: student?.programme ?? "",
					school: student?.school ?? "",
					avatarSeed: student?.avatarSeed ?? "",
					hostelId: assignment.hostelId,
					hostelName: hostel?.name ?? "Unknown",
					room: assignment.room,
					bedSpace: assignment.bedSpace,
					checkInAt: assignment.checkInAt,
				};
			})
			.sort(
				(a, b) =>
					a.hostelName.localeCompare(b.hostelName) ||
					a.room.localeCompare(b.room) ||
					a.bedSpace - b.bedSpace,
			)
			.slice(0, RESIDENT_LIMIT);
	},
});

export const issues = query({
	args: {
		status: v.optional(housingIssueStatus),
		type: v.optional(housingIssueType),
	},
	handler: async (ctx, { status, type }) => {
		let scanned: Doc<"housingIssues">[];
		if (status) {
			scanned = await ctx.db
				.query("housingIssues")
				.withIndex("by_status", (q) => q.eq("status", status))
				.collect();
		} else if (type) {
			scanned = await ctx.db
				.query("housingIssues")
				.withIndex("by_type", (q) => q.eq("type", type))
				.collect();
		} else {
			scanned = await ctx.db.query("housingIssues").collect();
		}

		const filtered =
			status && type ? scanned.filter((issue) => issue.type === type) : scanned;
		const newestFirst = filtered
			.sort((a, b) => b.reportedAt - a.reportedAt)
			.slice(0, ISSUE_LIMIT);

		const students = new Map<Id<"students">, Doc<"students">>();
		const hostels = new Map<Id<"hostels">, Doc<"hostels">>();
		for (const issue of newestFirst) {
			if (!students.has(issue.studentId)) {
				const student = await ctx.db.get(issue.studentId);
				if (student) students.set(issue.studentId, student);
			}
			if (!hostels.has(issue.hostelId)) {
				const hostel = await ctx.db.get(issue.hostelId);
				if (hostel) hostels.set(issue.hostelId, hostel);
			}
		}

		return newestFirst.map((issue) => ({
			_id: issue._id,
			type: issue.type,
			severity: issue.severity,
			status: issue.status,
			title: issue.title,
			detail: issue.detail,
			reportedAt: issue.reportedAt,
			resolvedAt: issue.resolvedAt ?? null,
			studentId: issue.studentId,
			studentName: students.get(issue.studentId)?.fullName ?? "Unknown",
			studentNumber: students.get(issue.studentId)?.studentNumber ?? "",
			hostelId: issue.hostelId,
			hostelName: hostels.get(issue.hostelId)?.name ?? "Unknown",
		}));
	},
});

/**
 * A housing issue is opened, worked on, and closed. Nothing else is
 * allowed, a closing note is required, and every move is written to the
 * audit log so the record of a hall is complete.
 */
export const setIssueStatus = mutation({
	args: {
		token: v.string(),
		issueId: v.id("housingIssues"),
		status: housingIssueStatus,
		note: v.optional(v.string()),
	},
	handler: async (ctx, { token, issueId, status, note }) => {
		const actor = await requireUnitOrOffice(
			ctx,
			token,
			"residence_life",
			"change a housing issue",
		);
		const issue = await ctx.db.get(issueId);
		if (!issue) throw new ConvexError("Housing issue not found.");
		if (!canMoveHousingIssue(issue.status, status)) {
			throw new ConvexError(
				`A housing issue that is ${issue.status.replace("_", " ")} cannot be made ${status.replace("_", " ")}.`,
			);
		}
		const trimmed = note?.trim() ?? "";
		if (status === "resolved" && !trimmed) {
			throw new ConvexError("Say what was done to solve it.");
		}
		await ctx.db.patch(issueId, {
			status,
			resolvedAt: status === "resolved" ? Date.now() : undefined,
		});
		await audit(ctx, {
			actorId: actor._id,
			action: "housing_issue_status",
			subject: "housing_issue",
			subjectId: issueId,
			studentId: issue.studentId,
			detail: `${actor.fullName} moved "${issue.title}" from ${issue.status.replace("_", " ")} to ${status.replace("_", " ")}.${trimmed ? ` ${trimmed}` : ""}`,
		});
	},
});

export const createIssue = mutation({
	args: {
		token: v.string(),
		studentId: v.id("students"),
		hostelId: v.id("hostels"),
		type: housingIssueType,
		severity,
		title: v.string(),
		detail: v.string(),
	},
	handler: async (ctx, args) => {
		const actor = await requireActor(ctx, args.token)
		const id = await ctx.db.insert("housingIssues", {
			studentId: args.studentId,
			hostelId: args.hostelId,
			type: args.type,
			severity: args.severity,
			status: "open",
			title: args.title,
			detail: args.detail,
			reportedAt: Date.now(),
		});
		await audit(ctx, {
			actorId: actor._id,
			action: "housing_issue",
			subject: "hostel",
			subjectId: args.hostelId,
			studentId: args.studentId,
			detail: `${actor.fullName} reported ${args.title} for a resident.`,
		});
		return id;
	},
});
