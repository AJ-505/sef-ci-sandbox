import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");
const sources = import.meta.glob(["./*.ts", "!./*.test.ts"], {
	eager: true,
	query: "?raw",
	import: "default",
}) as Record<string, string>;
const loaded = import.meta.glob(["./*.ts", "!./*.test.ts"], {
	eager: true,
}) as Record<string, Record<string, unknown>>;

const SIGNED_OUT = new Set(["session:roster", "session:signIn"]);
const RAW_BUILDERS = new Set(["./access.ts", "./session.ts"]);
const DAY = 86_400_000;

type Registered = {
	isPublic?: boolean;
	exportArgs?: () => string;
};

function publicFunctions() {
	return Object.entries(loaded).flatMap(([path, exports]) =>
		Object.entries(exports)
			.filter(([, value]) => (value as Registered)?.isPublic === true)
			.map(([name, value]) => ({
				id: `${path.slice(2, -3)}:${name}`,
				args: JSON.parse((value as Registered).exportArgs?.() ?? "null"),
			})),
	);
}

async function setup() {
	const t = convexTest({ schema, modules });
	const now = Date.now();
	async function person(
		layer: "vc" | "director" | "officer",
		token: string,
		fields: { active?: boolean; expiresAt?: number } = {},
	) {
		return t.run(async (ctx) => {
			const staffId = await ctx.db.insert("staff", {
				fullName: `${layer} ${token}`,
				email: `${token}@test.ng`,
				title: layer,
				layer,
				unit: layer === "officer" ? "guidance_counselling" : undefined,
				active: fields.active ?? true,
			});
			await ctx.db.insert("sessions", {
				token,
				staffId,
				via: "test",
				createdAt: now,
				lastSeenAt: now,
				expiresAt: fields.expiresAt ?? now + DAY,
			});
			return staffId;
		});
	}
	await person("officer", "officer");
	await person("director", "director");
	await person("officer", "retired", { active: false });
	await person("officer", "expired", { expiresAt: now - DAY });
	await t.run(async (ctx) =>
		ctx.db.insert("dataSources", {
			name: "Webhook",
			provider: "power_automate",
			description: "",
			touchpoint: "student_affairs",
			defaultDomain: "wellbeing",
			status: "connected",
			config: { webhookSecret: "wh_secret" },
			fieldMapping: [],
			responseCount: 0,
			signalCount: 0,
			createdAt: now,
		}),
	);
	return t;
}

describe("every public function", () => {
	it("is found by the scan", () => {
		expect(publicFunctions().length).toBeGreaterThan(80);
	});

	it("asks for a session token unless it is part of signing in", () => {
		const open = publicFunctions()
			.filter(({ id }) => !SIGNED_OUT.has(id))
			.filter(({ args }) => {
				const token = args?.value?.token;
				return token?.fieldType?.type !== "string" || token.optional;
			})
			.map(({ id }) => id);
		expect(open).toEqual([]);
	});

	it("is built through the session seam", () => {
		const raw = Object.entries(sources)
			.filter(([path]) => !RAW_BUILDERS.has(path))
			.filter(([, text]) =>
				/import\s*\{[^}]*\b(query|mutation|action)\b[^}]*\}\s*from\s*['"]\.\/_generated\/server['"]/.test(
					text,
				),
			)
			.map(([path]) => path);
		expect(raw).toEqual([]);
	});
});

describe("the session seam", () => {
	it("refuses a missing, expired or retired session", async () => {
		const t = await setup();
		for (const token of ["", "nobody", "expired"]) {
			await expect(t.query(api.analytics.overview, { token })).rejects.toThrow(
				"Sign in again to continue.",
			);
		}
		await expect(
			t.query(api.analytics.overview, { token: "retired" }),
		).rejects.toThrow("That account is no longer active.");
	});

	it("refuses a signed-out mutation and action", async () => {
		const t = await setup();
		await expect(
			t.mutation(api.inbox.markAllRead, { token: "nobody" }),
		).rejects.toThrow("Sign in again to continue.");
		await expect(
			t.action(api.forms.availableForms, { token: "nobody" }),
		).rejects.toThrow("Sign in again to continue.");
	});

	it("keeps director work away from an officer", async () => {
		const t = await setup();
		const fields = {
			name: "Form",
			provider: "manual" as const,
			description: "",
			touchpoint: "student_affairs" as const,
			defaultDomain: "wellbeing" as const,
			config: {},
			fieldMapping: [],
		};
		await expect(
			t.mutation(api.dataSources.create, { token: "officer", ...fields }),
		).rejects.toThrow("Your office cannot do this.");
		const made = await t.mutation(api.dataSources.create, {
			token: "director",
			...fields,
		});
		expect(made.id).toBeTruthy();
	});

	it("shows the webhook secret only to the director's office", async () => {
		const t = await setup();
		const secret = async (token: string) =>
			(await t.query(api.dataSources.list, { token })).map(
				({ source }) => source.config.webhookSecret,
			);
		expect(await secret("officer")).toEqual([undefined]);
		expect(await secret("director")).toEqual(["wh_secret"]);
	});

	it("makes a new webhook secret from a secure random source", async () => {
		const t = await setup();
		const made = await t.mutation(api.dataSources.create, {
			token: "director",
			name: "Flow",
			provider: "power_automate",
			description: "",
			touchpoint: "student_affairs",
			defaultDomain: "wellbeing",
			config: {},
			fieldMapping: [],
		});
		expect(made.webhookSecret).toMatch(/^wh_[0-9a-f]{48}$/);
	});
});
