import { describe, expect, it } from "vitest";
import { isSerious, mostSevereFirst, worseSeverity } from "./severity";

const sources = import.meta.glob(
	["./*.ts", "../src/**/*.ts", "../src/**/*.tsx", "!./*.test.ts", "!./severity.ts", "!./constants.ts"],
	{ eager: true, query: "?raw", import: "default" },
) as Record<string, string>;

describe("the severity scale", () => {
	it("orders and compares levels", () => {
		expect((["low", "critical", "medium", "high"] as const).slice().sort(mostSevereFirst)).toEqual([
			"critical",
			"high",
			"medium",
			"low",
		]);
		expect(worseSeverity("medium", "high")).toBe("high");
		expect(worseSeverity("critical", "low")).toBe("critical");
		expect(([undefined, "low", "medium", "high", "critical"] as const).map(isSerious)).toEqual([
			false,
			false,
			false,
			true,
			true,
		]);
	});

	it("is ranked in one place, with the office ladder in one other", () => {
		const copies = Object.entries(sources)
			.filter(([, text]) => /\b(low:\s*0,\s*medium:\s*1|critical:\s*0,\s*high:\s*1|officer:\s*0,\s*director:\s*1)\b/.test(text))
			.map(([file]) => file);
		expect(Object.keys(sources).length).toBeGreaterThan(60);
		expect(copies).toEqual([]);
	});
});
