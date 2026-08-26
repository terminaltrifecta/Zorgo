import { describe, expect, it, vi } from "vitest";
import { isUploadedFile, normalizeContactCategory } from "./utils";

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

describe("isUploadedFile", () => {
	it("accepts a File without throwing when the global File class is unavailable (Node 18 prod runtime)", () => {
		const file = new File(["hello"], "resume.pdf", { type: "text/plain" });

		vi.stubGlobal("File", undefined);
		try {
			expect(() => isUploadedFile(file)).not.toThrow();
			expect(isUploadedFile(file)).toBe(true);
		} finally {
			vi.unstubAllGlobals();
		}
	});

	it("rejects non-file form values", () => {
		expect(isUploadedFile("just a string")).toBe(false);
		expect(isUploadedFile(undefined)).toBe(false);
	});
});
