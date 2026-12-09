import { describe, expect, it } from "vitest";

const sources = import.meta.glob(["./*.ts", "!./*.test.ts"], {
	eager: true,
	query: "?raw",
	import: "default",
}) as Record<string, string>;

describe("a finding", () => {
	it("becomes a risk and an issue only through the findings module", () => {
		const callers = Object.entries(sources)
			.filter(([file]) => file !== "./findings.ts")
			.filter(([, text]) => /\b(upsertIndicator|raiseIssue)\(ctx/.test(text))
			.map(([file]) => file);
		expect(Object.keys(sources).length).toBeGreaterThan(30);
		expect(callers).toEqual([]);
	});
});

describe("a server refusal", () => {
	it("is a ConvexError, so the screen can show its words", () => {
		const plain = Object.entries(sources)
			.filter(([file]) => file !== "./forms.client.ts")
			.filter(([, text]) => /throw new Error\(/.test(text))
			.map(([file]) => file);
		expect(plain).toEqual([]);
	});
});

const screens = import.meta.glob(["../src/**/*.ts", "../src/**/*.tsx", "!../src/routeTree.gen.ts"], {
	eager: true,
	query: "?raw",
	import: "default",
}) as Record<string, string>;

describe("a screen", () => {
	it("takes its types from the server instead of forcing them", () => {
		const forced = Object.entries(screens)
			.filter(([, text]) => /\bas (never|any)\b|as unknown as/.test(text))
			.map(([file]) => file);
		expect(Object.keys(screens).length).toBeGreaterThan(40);
		expect(forced).toEqual([]);
	});
});
