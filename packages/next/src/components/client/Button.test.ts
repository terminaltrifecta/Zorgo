import { describe, it, expect } from "vitest";
import { buttonWidthClass } from "./Button";

describe("buttonWidthClass", () => {
	it("caps the auto variant at its content width (FT-02: no ~1200px button for two words)", () => {
		expect(buttonWidthClass("auto")).toBe("w-fit");
	});

	it("only lets the full variant stretch below the sm breakpoint", () => {
		const cls = buttonWidthClass("full");
		expect(cls).toContain("w-full");
		expect(cls).toContain("sm:w-fit");
	});
});
