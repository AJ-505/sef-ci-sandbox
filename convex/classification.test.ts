import { describe, expect, it } from "vitest";
import { classify } from "./classification";

const CONTEXT = { sourceName: "Welfare Check-in", defaultDomain: "wellbeing" as const };
const STRESS = "Over the last month, how often have you felt stressed?";
const SATISFIED = "How satisfied are you with campus life?";

function rate(question: string, answer: string) {
	return classify([{ question, answer }], [], CONTEXT);
}

describe("a scale answer", () => {
	it("reads a high score on a question about stress as the worst case", () => {
		expect(["1", "2", "3", "4", "5"].map((answer) => rate(STRESS, answer).severity)).toEqual([
			"low",
			"low",
			"medium",
			"high",
			"critical",
		]);
	});

	it("reads a low score on a question about satisfaction as the worst case", () => {
		expect(["1", "2", "3", "4", "5"].map((answer) => rate(SATISFIED, answer).severity)).toEqual([
			"high",
			"medium",
			"medium",
			"low",
			"low",
		]);
	});

	it("explains itself in words that match the level", () => {
		expect(rate(STRESS, "5").detail).toBe(`Gave a serious answer to "${STRESS}" in the Welfare Check-in form.`);
		expect(rate(STRESS, "3").detail).toBe(`Gave a worrying answer to "${STRESS}" in the Welfare Check-in form.`);
		expect(rate(STRESS, "1").detail).toBe("Sent in the Welfare Check-in form. Nothing worrying.");
	});
});
