import { describe, expect, it } from "vitest";
import { NO_COLUMNS, previewIsCurrent, sameMapping } from "./mapping";

describe("the column mapping of an import", () => {
	it("is the same when every column is the same", () => {
		const mapping = {
			numberColumn: "Student Number",
			percentColumn: "Percentage",
			attendedColumn: "",
			totalColumn: "",
		};
		expect(sameMapping(mapping, { ...mapping })).toBe(true);
	});

	it("is not the same when one column has changed", () => {
		const mapping = {
			numberColumn: "Student Number",
			percentColumn: "Percentage",
			attendedColumn: "",
			totalColumn: "",
		};
		expect(
			sameMapping(mapping, { ...mapping, numberColumn: "Matric Number" }),
		).toBe(false);
		expect(
			sameMapping(mapping, { ...mapping, totalColumn: "Classes Held" }),
		).toBe(false);
	});
});

describe("a preview of an import", () => {
	it("counts only while the columns are the ones it was made with", () => {
		const previewMapping = {
			numberColumn: "Student Number",
			percentColumn: "Percentage",
			attendedColumn: "",
			totalColumn: "",
		};

		expect(previewIsCurrent(previewMapping, previewMapping)).toBe(true);
		expect(
			previewIsCurrent(previewMapping, {
				...previewMapping,
				percentColumn: "Attendance Rate",
			}),
		).toBe(false);
	});

	it("does not count before the columns have been looked at", () => {
		expect(previewIsCurrent(null, NO_COLUMNS)).toBe(false);
	});
});
