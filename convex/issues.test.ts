import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");

const DAY = 86_400_000;

async function setup(status: "open" | "assigned" | "in_progress" = "assigned") {
	const t = convexTest({ schema, modules });
	const now = Date.now();

	const directorId = await t.run(async (ctx) =>
		ctx.db.insert("staff", {
			fullName: "Test Director",
			email: "director@test.ng",
			title: "Director",
			layer: "director",
			active: true,
		}),
	);
	const officerId = await t.run(async (ctx) =>
		ctx.db.insert("staff", {
			fullName: "Test Officer",
			email: "officer@test.ng",
			title: "Officer",
			layer: "officer",
			unit: "academic_support",
			active: true,
		}),
	);
	const otherOfficerId = await t.run(async (ctx) =>
		ctx.db.insert("staff", {
			fullName: "Other Officer",
			email: "other@test.ng",
			title: "Officer",
			layer: "officer",
			unit: "academic_support",
			active: true,
		}),
	);

	const directorToken = "token-director";
	const officerToken = "token-officer";
	for (const [token, staffId] of [
		[directorToken, directorId],
		[officerToken, officerId],
	] as const) {
		await t.run(async (ctx) =>
			ctx.db.insert("sessions", {
				token,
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
			studentNumber: "PAU/2025/0002",
			fullName: "Issue Student",
			email: "issue@test.ng",
			school: "School of Science and Technology",
			programme: "Computer Science",
			yearOfStudy: 3,
			cohort: "2023",
			enrolledAt: now,
			status: "at_risk",
			residence: "on_campus",
			gender: "male",
			onFinancialAid: false,
			gpa: 2.4,
			avatarSeed: "IS",
		}),
	);

	const indicatorId = await t.run(async (ctx) =>
		ctx.db.insert("riskIndicators", {
			studentId,
			type: "academic",
			level: "high",
			score: 70,
			rationale: "Grades fell",
			detectedAt: now,
			active: true,
		}),
	);

	const secondIndicatorId = await t.run(async (ctx) =>
		ctx.db.insert("riskIndicators", {
			studentId,
			type: "attendance",
			level: "medium",
			score: 45,
			rationale: "Attendance fell",
			detectedAt: now,
			active: true,
		}),
	);

	const alertId = await t.run(async (ctx) =>
		ctx.db.insert("alerts", {
			studentId,
			indicatorId,
			type: "academic",
			severity: "high",
			status,
			assignedUnit: "academic_support",
			summary: "Grades have fallen",
			createdAt: now,
			layer: "officer",
			assignedStaffId: officerId,
			dueAt: now + 5 * DAY,
		}),
	);

	return {
		t,
		alertId,
		studentId,
		indicatorId,
		officerId,
		otherOfficerId,
		secondIndicatorId,
		directorToken,
		officerToken,
	};
}

describe("handing an issue to somebody else", () => {
	it("keeps work that is in progress in progress", async () => {
		const { t, alertId, otherOfficerId, directorToken } = await setup(
			"in_progress",
		);

		await t.mutation(api.issues.assign, {
			token: directorToken,
			alertId,
			staffId: otherOfficerId,
			note: "Please take this one",
		});

		const alert = await t.run(async (ctx) => ctx.db.get(alertId));
		expect(alert?.status).toBe("in_progress");
		expect(alert?.assignedStaffId).toBe(otherOfficerId);

		const events = await t.run(async (ctx) =>
			ctx.db.query("issueEvents").collect(),
		);
		expect(events.some((event) => event.kind === "reassigned")).toBe(true);
	});

	it("puts work that was only handed out back to assigned", async () => {
		const { t, alertId, otherOfficerId, directorToken } = await setup(
			"assigned",
		);

		await t.mutation(api.issues.assign, {
			token: directorToken,
			alertId,
			staffId: otherOfficerId,
		});

		const alert = await t.run(async (ctx) => ctx.db.get(alertId));
		expect(alert?.status).toBe("assigned");
	});

	it("is not allowed to an officer", async () => {
		const { t, alertId, otherOfficerId, officerToken } = await setup();

		await expect(
			t.mutation(api.issues.assign, {
				token: officerToken,
				alertId,
				staffId: otherOfficerId,
			}),
		).rejects.toThrow(/director's office/i);
	});
});

describe("solving an issue", () => {
	it("closes the risk and takes the student off the at risk list", async () => {
		const { t, alertId, studentId, indicatorId, directorToken } =
			await setup("in_progress");

		await t.mutation(api.issues.resolve, {
			token: directorToken,
			alertId,
			outcome: "Weekly tutoring is in place and grades are back up.",
		});

		const alert = await t.run(async (ctx) => ctx.db.get(alertId));
		expect(alert?.status).toBe("resolved");
		expect(alert?.resolvedAt).toBeGreaterThan(0);

		const indicator = await t.run(async (ctx) => ctx.db.get(indicatorId));
		expect(indicator?.active).toBe(false);

		const student = await t.run(async (ctx) => ctx.db.get(studentId));
		expect(student?.status).toBe("active");
	});

	it("keeps the student at risk while another issue is open", async () => {
		const { t, alertId, studentId, secondIndicatorId, directorToken } =
			await setup("in_progress");
		const secondId = await t.run(async (ctx) =>
			ctx.db.insert("alerts", {
				studentId,
				indicatorId: secondIndicatorId,
				type: "attendance",
				severity: "medium",
				status: "open",
				assignedUnit: "academic_support",
				summary: "Attendance is low",
				createdAt: Date.now(),
				layer: "director",
				dueAt: Date.now() + 10 * DAY,
			}),
		);
		expect(secondId).not.toBe(alertId);

		await t.mutation(api.issues.resolve, {
			token: directorToken,
			alertId,
			outcome: "Resolved.",
		});

		const student = await t.run(async (ctx) => ctx.db.get(studentId));
		expect(student?.status).toBe("at_risk");
	});

	it("cannot be done twice", async () => {
		const { t, alertId, directorToken } = await setup("in_progress");
		await t.mutation(api.issues.resolve, {
			token: directorToken,
			alertId,
			outcome: "Resolved.",
		});

		await expect(
			t.mutation(api.issues.resolve, {
				token: directorToken,
				alertId,
				outcome: "Resolved again.",
			}),
		).rejects.toThrow(/already solved/i);
	});
});

describe("an issue a person is not holding", () => {
	it("cannot be started by somebody else", async () => {
		const { t, alertId, otherOfficerId, directorToken } = await setup();
		const otherToken = "token-other";
		await t.run(async (ctx) =>
			ctx.db.insert("sessions", {
				token: otherToken,
				staffId: otherOfficerId,
				via: "test",
				createdAt: Date.now(),
				lastSeenAt: Date.now(),
				expiresAt: Date.now() + DAY,
			}),
		);

		await expect(
			t.mutation(api.issues.start, { token: otherToken, alertId }),
		).rejects.toThrow(/holding this issue/i);
		expect(directorToken).toBeTruthy();
	});
});
