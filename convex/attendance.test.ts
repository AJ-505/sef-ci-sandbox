import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "./_generated/api";
import { attendanceLevel } from "./attendance";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");
const DAY = 86_400_000;

async function setup() {
	const t = convexTest({ schema, modules });
	const now = Date.now();
	await t.run(async (ctx) => {
		const staffId = await ctx.db.insert("staff", {
			fullName: "Test Director",
			email: "director@test.ng",
			title: "Director",
			layer: "director",
			active: true,
		});
		await ctx.db.insert("sessions", {
			token: "director",
			staffId,
			via: "test",
			createdAt: now,
			lastSeenAt: now,
			expiresAt: now + DAY,
		});
		for (const number of ["0001", "0002"]) {
			await ctx.db.insert("students", {
				studentNumber: `PAU/2025/${number}`,
				fullName: `Student ${number}`,
				email: `${number}@test.ng`,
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
			});
		}
	});
	return t;
}

describe("an attendance row", () => {
	it("is judged by the floor, the class count and the two bands", () => {
		expect(attendanceLevel({ attended: 90, total: 100, percentage: 90 })).toBeNull();
		expect(attendanceLevel({ attended: 8, total: 10, percentage: 82 })).toBe("medium");
		expect(attendanceLevel({ attended: 7, total: 10, percentage: 75 })).toBe("high");
		expect(attendanceLevel({ attended: 6, total: 10, percentage: 60 })).toBe("critical");
		expect(attendanceLevel({ attended: 2, total: 5, percentage: 40 })).toBeNull();
		expect(attendanceLevel({ attended: 0, total: 0, percentage: 60 })).toBe("critical");
	});
});

describe("a file that gives only a percentage", () => {
	it("is flagged the same way in the preview and the save, with honest words", async () => {
		const t = await setup();
		const csv = "Matric,Percent\nPAU/2025/0001,62\nPAU/2025/0002,95\n";
		const columns = { csv, studentNumberColumn: "Matric", percentageColumn: "Percent" };
		const preview = await t.mutation(api.attendance.preview, { token: "director", ...columns });
		const saved = await t.mutation(api.attendance.commit, {
			token: "director",
			period: "2026-S1",
			...columns,
		});
		expect(preview.belowFloor).toBe(1);
		expect(saved.belowFloor).toBe(1);
		expect(saved.opened).toBe(1);
		const summaries = await t.run(async (ctx) =>
			(await ctx.db.query("alerts").collect()).map((alert) => alert.summary),
		);
		expect(summaries).toEqual(["Attended 62% of classes in 2026-S1."]);
	});
});

describe("the import page", () => {
	it("gets the floor and both bands from the server", async () => {
		const t = await setup();
		const rule = await t.query(api.attendance.rules, { token: "director" });
		expect(rule).toEqual({ floor: 85, minClasses: 10, highBelow: 80, criticalBelow: 70 });
	});

	it("lists each saved file, newest first, with what it applied", async () => {
		const t = await setup();
		const csv = "Matric,Percent\nPAU/2025/0001,62\nPAU/2025/9999,95\n";
		const columns = { csv, studentNumberColumn: "Matric", percentageColumn: "Percent" };
		await t.mutation(api.attendance.commit, { token: "director", period: "2026-S1", ...columns });
		await t.mutation(api.attendance.commit, { token: "director", period: "2026-S2", ...columns });
		const imports = await t.query(api.attendance.recentImports, { token: "director" });
		expect(imports.map(({ fileName, rows, applied, skipped }) => ({ fileName, rows, applied, skipped }))).toEqual([
			{ fileName: "SIMS attendance 2026-S2", rows: 2, applied: 1, skipped: 1 },
			{ fileName: "SIMS attendance 2026-S1", rows: 2, applied: 1, skipped: 1 },
		]);
	});
});
