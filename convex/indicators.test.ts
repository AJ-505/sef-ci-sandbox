import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { upsertIndicator } from "./indicators";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");

async function setup() {
	const t = convexTest({ schema, modules });
	const studentId = await t.run(async (ctx) =>
		ctx.db.insert("students", {
			studentNumber: "PAU/2025/0003",
			fullName: "Indicator Student",
			email: "indicator@test.ng",
			school: "School of Science and Technology",
			programme: "Computer Science",
			yearOfStudy: 2,
			cohort: "2024",
			enrolledAt: Date.now(),
			status: "active",
			residence: "on_campus",
			gender: "female",
			onFinancialAid: false,
			gpa: 3.4,
			avatarSeed: "IS",
		}),
	);
	const find = (severity: "low" | "medium" | "high" | "critical", rationale: string, at: number) =>
		t.run(async (ctx) => upsertIndicator(ctx, studentId, "wellbeing", severity, rationale, at));
	const read = () => t.run(async (ctx) => ctx.db.query("riskIndicators").collect());
	return { find, read };
}

describe("a live risk", () => {
	it("keeps the reason for its level when a milder finding arrives", async () => {
		const { find, read } = await setup();
		await find("high", "Gave a serious answer about stress.", 1);
		await find("medium", "Gave a worrying answer about sleep.", 2);
		expect(await read()).toMatchObject([
			{ level: "high", score: 70, rationale: "Gave a serious answer about stress.", detectedAt: 1 },
		]);
	});

	it("takes the reason of a finding that is as bad or worse", async () => {
		const { find, read } = await setup();
		await find("medium", "Gave a worrying answer about sleep.", 1);
		await find("critical", "Wrote about self-harm.", 2);
		await find("critical", "Asked for help today.", 3);
		expect(await read()).toMatchObject([
			{ level: "critical", score: 90, rationale: "Asked for help today.", detectedAt: 3 },
		]);
	});
});
