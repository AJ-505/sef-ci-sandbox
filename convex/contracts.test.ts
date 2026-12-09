import { convexTest } from "convex-test";
import { makeFunctionReference } from "convex/server";
import { describe, expect, it } from "vitest";
import { internal } from "./_generated/api";
import type { StaffLayer } from "./constants";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");
const exported = import.meta.glob(["./*.ts", "!./*.test.ts"], { eager: true }) as Record<
	string,
	Record<string, unknown>
>;

type Registered = { isQuery?: boolean; isPublic?: boolean; exportArgs?: () => string };

function signInOnlyQueries() {
	return Object.entries(exported).flatMap(([file, members]) =>
		Object.entries(members).flatMap(([name, member]) => {
			const fn = member as Registered;
			if (!fn?.isQuery || !fn.isPublic || !fn.exportArgs) return [];
			const fields: Record<string, { optional: boolean }> = JSON.parse(fn.exportArgs()).value ?? {};
			if (Object.entries(fields).some(([field, spec]) => field !== "token" && !spec.optional)) return [];
			return [{ name: `${file.slice(2, -3)}:${name}`, needsToken: "token" in fields }];
		}),
	);
}

async function seeded() {
	const t = convexTest({ schema, modules });
	await t.action(internal.seed.seed, { count: 40 });
	const tokens = await t.run(async (ctx) => {
		const result: Partial<Record<StaffLayer, string>> = {};
		for (const member of await ctx.db.query("staff").collect()) {
			if (result[member.layer] || !member.active) continue;
			const token = `contract-${member.layer}`;
			await ctx.db.insert("sessions", {
				token,
				staffId: member._id,
				via: "test",
				createdAt: Date.now(),
				lastSeenAt: Date.now(),
				expiresAt: Date.now() + 86_400_000,
			});
			result[member.layer] = token;
		}
		return result;
	});
	return { t, tokens };
}

describe("every screen read that needs only a sign-in", () => {
	it("answers in the shape it promises, for every office", { timeout: 60_000 }, async () => {
		const reads = signInOnlyQueries();
		expect(reads.length).toBeGreaterThan(30);
		const { t, tokens } = await seeded();
		expect(Object.keys(tokens).sort()).toEqual(["director", "officer", "vc"]);
		const broken: string[] = [];
		for (const [layer, token] of Object.entries(tokens)) {
			for (const { name, needsToken } of reads) {
				try {
					await t.query(makeFunctionReference<"query">(name), needsToken ? { token } : {});
				} catch (error) {
					const message = error instanceof Error ? error.message : String(error);
					if (!/Your office cannot do this|Only the director's office/.test(message)) broken.push(`${layer} ${name}: ${message.split("\n")[0]}`);
				}
			}
		}
		expect(broken).toEqual([]);
	});
});
