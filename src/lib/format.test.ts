import { describe, expect, it } from "vitest";
import { distinctPhrases, formatCount } from "./format";

describe("formatCount", () => {
	it("agrees with the number", () => {
		expect(formatCount(0, "contact")).toBe("0 contacts");
		expect(formatCount(1, "contact")).toBe("1 contact");
		expect(formatCount(1200, "record")).toBe("1,200 records");
	});
});

describe("distinctPhrases", () => {
	it("drops a phrase that a longer one already says", () => {
		expect(distinctPhrases(["Andela", "SIWES Andela"])).toEqual(["SIWES Andela"]);
		expect(distinctPhrases(["Debate Club", "President, Debate Club", "Robotics"])).toEqual([
			"President, Debate Club",
			"Robotics",
		]);
	});

	it("keeps one copy of a repeated phrase", () => {
		expect(distinctPhrases(["Hall: Faith", "Hall: Faith"])).toEqual(["Hall: Faith"]);
	});
});
