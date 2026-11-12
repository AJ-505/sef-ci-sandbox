import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");

const DAY = 86_400_000;

async function setup() {
	const t = convexTest({ schema, modules });
	const now = Date.now();

	const officerId = await t.run(async (ctx) =>
		ctx.db.insert("staff", {
			fullName: "Mentorship Officer",
			email: "mentor@test.ng",
			title: "Mentorship Officer",
			layer: "officer",
			unit: "mentoring",
			active: true,
		}),
	);
	const residenceOfficerId = await t.run(async (ctx) =>
		ctx.db.insert("staff", {
			fullName: "Residence Officer",
			email: "residence@test.ng",
			title: "Residence Officer",
			layer: "officer",
			unit: "residence_life",
			active: true,
		}),
	);
	const token = "token-mentoring";
	const residenceToken = "token-residence";
	for (const [sessionToken, staffId] of [
		[token, officerId],
		[residenceToken, residenceOfficerId],
	] as const) {
		await t.run(async (ctx) =>
			ctx.db.insert("sessions", {
				token: sessionToken,
				staffId,
				via: "test",
				createdAt: now,
				lastSeenAt: now,
				expiresAt: now + DAY,
			}),
		);
	}

	const studentId = await t.run(async (ctx) =>
		ctx.db.insert("students", {
			studentNumber: "PAU/2025/0003",
			fullName: "Mentee",
			email: "mentee@test.ng",
			school: "School of Media and Communication",
			programme: "Mass Communication",
			yearOfStudy: 2,
			cohort: "2025",
			enrolledAt: now,
			status: "active",
			residence: "on_campus",
			gender: "female",
			onFinancialAid: false,
			gpa: 3.4,
			avatarSeed: "MT",
		}),
	);

	const mentorId = await t.run(async (ctx) =>
		ctx.db.insert("mentors", {
			fullName: "Test Mentor",
			email: "mentor2@test.ng",
			department: "Computer Science",
			role: "Lecturer",
			expertise: ["Careers"],
			capacity: 2,
			status: "available",
			joinedAt: now,
			avatarSeed: "TM",
		}),
	);

	const requestId = await t.run(async (ctx) =>
		ctx.db.insert("mentorRequests", {
			studentId,
			requestedFocus: "Careers",
			reason: "I need help choosing a course",
			status: "pending",
			createdAt: now,
		}),
	);

	const assignmentId = await t.run(async (ctx) =>
		ctx.db.insert("mentorAssignments", {
			studentId,
			mentorId,
			status: "active",
			focus: "Careers",
			notes: "",
			sessions: 2,
			requestedAt: now,
			lastSessionAt: now,
		}),
	);

	const hostelId = await t.run(async (ctx) =>
		ctx.db.insert("hostels", {
			name: "Test Hall",
			gender: "female",
			capacity: 100,
			location: "Campus",
			amenities: ["Wi-Fi"],
		}),
	);

	const housingIssueId = await t.run(async (ctx) =>
		ctx.db.insert("housingIssues", {
			studentId,
			hostelId,
			type: "maintenance",
			severity: "medium",
			status: "open",
			title: "The tap does not close",
			detail: "Water keeps running in room 12",
			reportedAt: now,
		}),
	);

	return {
		t,
		token,
		residenceToken,
		studentId,
		mentorId,
		requestId,
		assignmentId,
		hostelId,
		housingIssueId,
	};
}

describe("a mentor pairing", () => {
	it("cannot be pushed back to pending once it is finished", async () => {
		const { t, token, assignmentId } = await setup();

		await t.mutation(api.mentorship.setAssignmentStatus, {
			token,
			assignmentId,
			status: "completed",
		});

		await expect(
			t.mutation(api.mentorship.setAssignmentStatus, {
				token,
				assignmentId,
				status: "pending",
			}),
		).rejects.toThrow(/cannot be made/i);

		const assignment = await t.run(async (ctx) => ctx.db.get(assignmentId));
		expect(assignment?.status).toBe("completed");
	});

	it("records when it ended", async () => {
		const { t, token, assignmentId } = await setup();

		await t.mutation(api.mentorship.setAssignmentStatus, {
			token,
			assignmentId,
			status: "completed",
		});

		const assignment = await t.run(async (ctx) => ctx.db.get(assignmentId));
		expect(assignment?.completedAt).toBeGreaterThan(0);
	});

	it("cannot jump straight from pending to completed", async () => {
		const { t, token, requestId } = await setup();

		await expect(
			t.mutation(api.mentorship.setAssignmentStatus, {
				token,
				assignmentId: requestId as never,
				status: "completed",
			}),
		).rejects.toThrow();
	});

	it("counts a meeting that was written down", async () => {
		const { t, token, assignmentId } = await setup();

		await t.mutation(api.mentorship.logSession, { token, assignmentId });

		const assignment = await t.run(async (ctx) => ctx.db.get(assignmentId));
		expect(assignment?.sessions).toBe(3);
		expect(assignment?.lastSessionAt).toBeGreaterThan(0);
	});

	it("can be declined while it is still open", async () => {
		const { t, token, requestId } = await setup();

		await t.mutation(api.mentorship.declineRequest, {
			token,
			requestId,
			reason: "No mentor is free this term.",
		});

		const request = await t.run(async (ctx) => ctx.db.get(requestId));
		expect(request?.status).toBe("declined");
		expect(request?.outcome).toMatch(/no mentor is free/i);
	});
});

describe("a housing issue", () => {
	it("cannot be opened again once it is closed", async () => {
		const { t, residenceToken, housingIssueId } = await setup();

		await t.mutation(api.residence.setIssueStatus, {
			token: residenceToken,
			issueId: housingIssueId,
			status: "resolved",
			note: "The tap was replaced.",
		});

		await expect(
			t.mutation(api.residence.setIssueStatus, {
				token: residenceToken,
				issueId: housingIssueId,
				status: "open",
			}),
		).rejects.toThrow(/cannot be made/i);
	});

	it("needs a note before it can be closed", async () => {
		const { t, residenceToken, housingIssueId } = await setup();

		await expect(
			t.mutation(api.residence.setIssueStatus, {
				token: residenceToken,
				issueId: housingIssueId,
				status: "resolved",
			}),
		).rejects.toThrow(/what was done/i);
	});

	it("is written to the audit log when it moves", async () => {
		const { t, residenceToken, housingIssueId, studentId } = await setup();

		await t.mutation(api.residence.setIssueStatus, {
			token: residenceToken,
			issueId: housingIssueId,
			status: "in_progress",
			note: "A plumber has been called.",
		});

		const audit = await t.run(async (ctx) =>
			ctx.db.query("auditLog").collect(),
		);
		expect(audit.length).toBe(1);
		expect(audit[0].action).toBe("housing_issue_status");
		expect(audit[0].studentId).toBe(studentId);
		expect(audit[0].detail).toMatch(/plumber/i);
	});

	it("moves from open to in progress and on to closed", async () => {
		const { t, residenceToken, housingIssueId } = await setup();

		await t.mutation(api.residence.setIssueStatus, {
			token: residenceToken,
			issueId: housingIssueId,
			status: "in_progress",
		});
		await t.mutation(api.residence.setIssueStatus, {
			token: residenceToken,
			issueId: housingIssueId,
			status: "resolved",
			note: "Fixed.",
		});

		const issue = await t.run(async (ctx) => ctx.db.get(housingIssueId));
		expect(issue?.status).toBe("resolved");
		expect(issue?.resolvedAt).toBeGreaterThan(0);
	});
});
