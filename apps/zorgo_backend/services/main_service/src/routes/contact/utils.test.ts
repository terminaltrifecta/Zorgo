import { describe, expect, it } from "vitest";
import { normalizeContactCategory } from "./utils";

describe("normalizeContactCategory", () => {
	it.each([
		["Job Applicant", "careers"],
		["Careers", "careers"],
		["Resume", "careers"],
		["Employment Application", "careers"],
		["General Inquiry", "questions"],
		["Questions", "questions"],
		["", "questions"],
		[undefined, "questions"],
		["Something entirely unrecognized", "questions"],
	])("maps %s -> %s", (input, expected) => {
		expect(normalizeContactCategory(input)).toBe(expected);
	});
});
