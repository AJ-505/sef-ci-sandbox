import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api, internal } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");

const DAY = 86_400_000;

async function setup() {
	const t = convexTest({ schema, modules });
	const now = Date.now();

	const staffId = await t.run(async (ctx) =>
		ctx.db.insert("staff", {
			fullName: "Sweep Tester",
			email: "sweep@test.ng",
			title: "Tester",
			layer: "officer",
			active: true,
		}),
	);

	await t.run(async (ctx) =>
		ctx.db.insert("sessions", {
			token: "expired-token",
			staffId,
			via: "test",
			createdAt: now - 30 * DAY,
			lastSeenAt: now - 30 * DAY,
			expiresAt: now - DAY,
		}),
	);
	await t.run(async (ctx) =>
		ctx.db.insert("sessions", {
			token: "live-token",
			staffId,
			via: "test",
			createdAt: now,
			lastSeenAt: now,
			expiresAt: now + DAY,
		}),
	);

	return { t, staffId };
}

describe("expired sessions", () => {
	it("are removed by the sweep, not only when the person signs in again", async () => {
		const { t } = await setup();

		const result = await t.mutation(internal.housekeeping.sweepSessions, {});
		expect(result.removed).toBe(1);

		const sessions = await t.run(async (ctx) =>
			ctx.db.query("sessions").collect(),
		);
		expect(sessions.length).toBe(1);
		expect(sessions[0].token).toBe("live-token");
	});
});

describe("an election", () => {
	it("takes its phase from its dates", async () => {
		const { t } = await setup();
		const now = Date.now();
		await t.run(async (ctx) =>
			ctx.db.insert("elections", {
				title: "Test Election",
				academicYear: "2026/2027",
				nominationsOpenAt: now - 10 * DAY,
				votingOpensAt: now - 2 * DAY,
				votingClosesAt: now + 5 * DAY,
				eligibleVoters: 100,
				ballotsCast: 10,
			}),
		);
		await t.run(async (ctx) =>
			ctx.db.insert("elections", {
				title: "Old Election",
				academicYear: "2025/2026",
				nominationsOpenAt: now - 400 * DAY,
				votingOpensAt: now - 380 * DAY,
				votingClosesAt: now - 370 * DAY,
				eligibleVoters: 100,
				ballotsCast: 90,
			}),
		);

		const rows = await t.query(api.studentLife.elections, {
			token: "live-token",
		});
		const phases = new Map(rows.map((row) => [row.title, row.phase]));

		expect(phases.get("Test Election")).toBe("voting");
		expect(phases.get("Old Election")).toBe("closed");
		expect(rows.find((row) => row.title === "Test Election")?.inProgress).toBe(
			true,
		);
		expect(rows.find((row) => row.title === "Old Election")?.inProgress).toBe(
			false,
		);
	});
});
