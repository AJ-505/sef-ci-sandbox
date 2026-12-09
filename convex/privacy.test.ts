import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");
const DAY = 86_400_000;
const CONDUCT = "Found with a stolen exam paper in the hall.";

async function setup() {
	const t = convexTest({ schema, modules });
	const now = Date.now();
	const people = {
		affairs: { layer: "officer", unit: "student_affairs" },
		medical: { layer: "officer", unit: "medical_centre" },
		director: { layer: "director" },
		vc: { layer: "vc" },
	} as const;
	await t.run(async (ctx) => {
		for (const [token, person] of Object.entries(people)) {
			const staffId = await ctx.db.insert("staff", {
				fullName: `Staff ${token}`,
				email: `${token}@test.ng`,
				title: token,
				active: true,
				...person,
			});
			await ctx.db.insert("sessions", {
				token,
				staffId,
				via: "test",
				createdAt: now,
				lastSeenAt: now,
				expiresAt: now + DAY,
			});
		}
	});
	const studentId: Id<"students"> = await t.run(async (ctx) =>
		ctx.db.insert("students", {
			studentNumber: "PAU/2025/0042",
			fullName: "Test Student",
			email: "student@test.ng",
			school: "School of Science and Technology",
			programme: "Computer Science",
			yearOfStudy: 2,
			cohort: "2025",
			enrolledAt: now,
			status: "active",
			residence: "on_campus",
			gender: "male",
			onFinancialAid: false,
			gpa: 3.0,
			avatarSeed: "TS",
		}),
	);
	await t.mutation(api.capture.record, {
		token: "affairs",
		studentId,
		category: "conduct_note",
		note: CONDUCT,
	});
	const concern = await t.mutation(api.capture.raiseConcern, {
		token: "affairs",
		studentId,
		category: "career_guidance",
		severity: "high",
		note: "Has stopped coming to class.",
	});
	return { t, studentId, alertId: concern.alertId as Id<"alerts"> };
}

const READERS = [
	["affairs", true],
	["medical", false],
	["director", true],
	["vc", false],
] as const;

describe("a restricted record", () => {
	it("keeps its text out of the issue trail", async () => {
		const { t, alertId } = await setup();
		for (const [token, revealable] of READERS) {
			const detail = await t.query(api.issues.detail, { token, alertId });
			const conduct = detail?.trail.find((row) => row.title === "Conduct note");
			expect(conduct).toMatchObject({ detail: "", redacted: true, revealable });
		}
	});

	it("keeps its text out of the student profile", async () => {
		const { t, studentId } = await setup();
		for (const [token, revealable] of READERS) {
			const profile = await t.query(api.analytics.studentProfile, {
				token,
				studentId,
			});
			const conduct = profile?.signals.find((row) => row.title === "Conduct note");
			expect(conduct).toMatchObject({ detail: "", redacted: true, revealable });
		}
	});

	it("keeps its text out of the touchpoint page", async () => {
		const { t } = await setup();
		for (const [token, revealable] of READERS) {
			const page = await t.query(api.analytics.touchpointDetail, {
				token,
				source: "student_affairs",
			});
			const conduct = page.recent.find((row) => row.title === "Conduct note");
			expect(conduct).toMatchObject({ detail: "", redacted: true, revealable });
		}
	});

	it("comes back only through an audited reveal by an office that may read it", async () => {
		const { t, studentId } = await setup();
		const profile = await t.query(api.analytics.studentProfile, {
			token: "director",
			studentId,
		});
		const logId = profile?.signals.find((row) => row.title === "Conduct note")?.logId;
		if (!logId) throw new Error("The conduct note has no log.");
		await expect(
			t.mutation(api.capture.revealNote, {
				token: "medical",
				logId,
				reason: "I want to read it",
			}),
		).rejects.toThrow("Your office does not read this record.");
		const shown = await t.mutation(api.capture.revealNote, {
			token: "director",
			logId,
			reason: "Disciplinary panel review",
		});
		expect(shown.note).toBe(CONDUCT);
		const trail = await t.query(api.audit.trail, {
			token: "director",
			action: "reveal_restricted",
		});
		expect(trail[0].detail).toContain("Disciplinary panel review");
	});
});

describe("the audit trail", () => {
	it("names offices and record kinds in words, not code names", async () => {
		const { t, studentId } = await setup();
		const profile = await t.query(api.analytics.studentProfile, { token: "director", studentId });
		const logId = profile?.signals.find((row) => row.title === "Conduct note")?.logId;
		if (!logId) throw new Error("The conduct note has no log.");
		await t.mutation(api.capture.revealNote, { token: "director", logId, reason: "Disciplinary panel review" });
		const trail = await t.query(api.audit.trail, { token: "director" });
		expect(trail.map((row) => row.action).sort()).toEqual(["raise_concern", "reveal_restricted"]);
		expect(trail.filter((row) => /\b[a-z]+_[a-z_]+\b/.test(row.detail)).map((row) => row.detail)).toEqual([]);
	});
});

describe("a clinical concern", () => {
	it("can be raised without saying what was said, and keeps no text", async () => {
		const { t, studentId } = await setup();
		const raised = await t.mutation(api.capture.raiseConcern, {
			token: "medical",
			studentId,
			category: "clinic_visit",
			severity: "critical",
			note: "Private words from the consultation.",
		});
		const leaks = await t.run(async (ctx) => {
			const text = JSON.stringify([
				await ctx.db.query("alerts").collect(),
				await ctx.db.query("logs").collect(),
				await ctx.db.query("signals").collect(),
				await ctx.db.query("riskIndicators").collect(),
				await ctx.db.query("notifications").collect(),
				await ctx.db.query("issueEvents").collect(),
			]);
			return text.includes("Private words");
		});
		expect(raised.alertId).not.toBeNull();
		expect(leaks).toBe(false);

		const silent = await t.mutation(api.capture.raiseConcern, {
			token: "medical",
			studentId,
			category: "counselling_session",
			severity: "high",
			note: "",
		});
		expect(silent.alertId).not.toBeNull();
	});
});
