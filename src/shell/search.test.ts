import { describe, expect, it } from "vitest";
import {
	type Entry,
	groupHits,
	matchToken,
	prepare,
	search,
	splitMarks,
} from "./search";

const entries: Entry<string>[] = [
	{
		id: "s1",
		kind: "student",
		title: "Ada Okafor",
		detail: "PAU/2022/0141 · Computer Science",
		terms: ["Hall: Pioneer Hall", "Club: Debate Society"],
		target: "/students/s1",
	},
	{
		id: "s2",
		kind: "student",
		title: "Adaeze Bello",
		detail: "PAU/2021/0007 · Economics",
		terms: ["Club: Chess Club"],
		target: "/students/s2",
	},
	{
		id: "s3",
		kind: "student",
		title: "Tunde Bakare",
		detail: "PAU/2023/0310 · Law",
		terms: ["SIWES: Dangote Group"],
		target: "/students/s3",
	},
	{
		id: "t1",
		kind: "touchpoint",
		title: "Careers and Employability",
		detail: "CV reviews, SIWES and internship placements",
		terms: ["careers"],
		target: "/?tp=careers",
	},
	{
		id: "p1",
		kind: "page",
		title: "Issues",
		detail: "Concerns being handled",
		terms: [],
		target: "/issues",
	},
];

const prepared = prepare(entries);

describe("matchToken", () => {
	it("ranks a prefix above a word start above a middle match", () => {
		const prefix = matchToken("ada", "ada okafor");
		const word = matchToken("oka", "ada okafor");
		const middle = matchToken("kaf", "ada okafor");
		expect(prefix?.score).toBeGreaterThan(word?.score ?? 0);
		expect(word?.score).toBeGreaterThan(middle?.score ?? 0);
	});

	it("matches letters in order when they are not side by side", () => {
		const match = matchToken("aok", "ada okafor");
		expect(match?.marks).toEqual([0, 4, 5]);
	});

	it("rejects letters that are out of order", () => {
		expect(matchToken("koa", "ada okafor")).toBeNull();
	});
});

describe("search", () => {
	it("puts the exact name first", () => {
		const hits = search(prepared, "ada");
		expect(hits.map((hit) => hit.entry.id).slice(0, 2)).toEqual(["s1", "s2"]);
	});

	it("needs every word to match", () => {
		expect(search(prepared, "ada bello").map((hit) => hit.entry.id)).toEqual([
			"s2",
		]);
	});

	it("finds a student by a touchpoint detail and says why", () => {
		const [hit] = search(prepared, "debate");
		expect(hit.entry.id).toBe("s1");
		expect(hit.because).toBe("Club: Debate Society");
	});

	it("finds a student by number", () => {
		expect(search(prepared, "2023/0310")[0].entry.id).toBe("s3");
	});

	it("finds touchpoints and pages", () => {
		expect(search(prepared, "careers")[0].entry.kind).toBe("touchpoint");
		expect(search(prepared, "issues")[0].entry.id).toBe("p1");
	});

	it("returns nothing for an empty query", () => {
		expect(search(prepared, "   ")).toEqual([]);
	});

	it("stays fast on a large list", () => {
		const many = prepare(
			Array.from({ length: 5000 }, (_, index) => ({
				...entries[index % entries.length],
				id: String(index),
			})),
		);
		const started = performance.now();
		for (let round = 0; round < 20; round++) search(many, "ada ok");
		expect((performance.now() - started) / 20).toBeLessThan(16);
	});
});

describe("groupHits", () => {
	it("caps each kind and orders groups by their best hit", () => {
		const groups = groupHits(search(prepared, "a"), 1);
		expect(groups.every((group) => group.hits.length === 1)).toBe(true);
		const best = groups.map((group) => group.hits[0].score);
		expect(best).toEqual([...best].sort((a, b) => b - a));
	});
});

describe("splitMarks", () => {
	it("joins marked letters that sit together", () => {
		expect(splitMarks("Ada", [0, 1])).toEqual([
			{ text: "Ad", marked: true },
			{ text: "a", marked: false },
		]);
	});
});
