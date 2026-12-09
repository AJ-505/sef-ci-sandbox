import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");
const DAY = 86_400_000;
const RAISER_NEWS = new Set([
	"concern_picked_up",
	"concern_returned",
	"concern_decided",
	"concern_resolved",
]);

async function setup() {
	const t = convexTest({ schema, modules });
	const now = Date.now();
	const people = {
		raiser: { layer: "officer", unit: "student_affairs" },
		helper: { layer: "officer", unit: "guidance_counselling" },
		director: { layer: "director" },
		vc: { layer: "vc" },
	} as const;
	const ids = await t.run(async (ctx) => {
		const made: Record<string, Id<"staff">> = {};
		for (const [token, person] of Object.entries(people)) {
			made[token] = await ctx.db.insert("staff", {
				fullName: `Staff ${token}`,
				email: `${token}@test.ng`,
				title: token,
				active: true,
				...person,
			});
			await ctx.db.insert("sessions", {
				token,
				staffId: made[token],
				via: "test",
				createdAt: now,
				lastSeenAt: now,
				expiresAt: now + DAY,
			});
		}
		return made;
	});
	const studentId = await t.run(async (ctx) =>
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
	async function raise(token: string) {
		const raised = await t.mutation(api.capture.raiseConcern, {
			token,
			studentId,
			category: "career_guidance",
			severity: "high",
			note: "Has stopped coming to class.",
		});
		if (!raised.alertId) throw new Error("No issue was opened.");
		return raised.alertId;
	}
	async function news(token: string) {
		const items = await t.query(api.inbox.list, { token });
		return items.filter((item) => RAISER_NEWS.has(item.kind)).map((item) => item.kind);
	}
	async function desk(token: string) {
		return t.query(api.issues.onMyDeskCount, { token });
	}
	return { t, ids, raise, news, desk };
}

describe("the person who raised a concern", () => {
	it("hears each time the issue moves, in order", async () => {
		const { t, ids, raise, news, desk } = await setup();
		const alertId = await raise("raiser");
		expect(await desk("director")).toBe(1);

		await t.mutation(api.issues.assign, { token: "director", alertId, staffId: ids.helper });
		expect(await desk("director")).toBe(0);
		expect(await desk("helper")).toBe(1);
		expect(await desk("raiser")).toBe(0);

		await t.mutation(api.issues.escalate, { token: "helper", alertId, note: "Needs the director." });
		await t.mutation(api.issues.escalate, { token: "director", alertId, note: "Needs the VC." });
		expect(await desk("vc")).toBe(1);
		await t.mutation(api.issues.returnWithDecision, { token: "vc", alertId, note: "Approve support." });
		await t.mutation(api.issues.resolve, { token: "director", alertId, outcome: "Support given." });

		expect((await news("raiser")).reverse()).toEqual([
			"concern_picked_up",
			"concern_returned",
			"concern_returned",
			"concern_decided",
			"concern_resolved",
		]);
		expect(await desk("director")).toBe(0);
	});

	it("is not told about a step they took themselves", async () => {
		const { t, ids, raise, news } = await setup();
		const alertId = await raise("director");
		await t.mutation(api.issues.assign, { token: "director", alertId, staffId: ids.director });
		await t.mutation(api.issues.escalate, { token: "director", alertId, note: "Needs the VC." });
		await t.mutation(api.issues.returnWithDecision, { token: "vc", alertId, note: "Approve support." });
		await t.mutation(api.issues.resolve, { token: "director", alertId, outcome: "Support given." });
		expect(await news("director")).toEqual(["concern_decided"]);
	});

	it("is not told when they hand their own concern to someone else", async () => {
		const { t, ids, raise, news } = await setup();
		const alertId = await raise("director");
		await t.mutation(api.issues.assign, { token: "director", alertId, staffId: ids.helper });
		expect(await news("director")).toEqual([]);
		expect(await news("helper")).toEqual([]);
	});
});

describe("handing out work", () => {
	it("refuses a hand-up to a higher office", async () => {
		const { t, ids, raise } = await setup();
		const alertId = await raise("raiser");
		await expect(
			t.mutation(api.issues.assign, { token: "director", alertId, staffId: ids.vc }),
		).rejects.toThrow("You can only hand work to your own office or the offices below it.");
	});
});
