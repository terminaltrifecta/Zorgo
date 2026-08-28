import { describe, it, expect } from "vitest";
import { buttonWidthClass, BUTTON_DEFAULT_ITEM_CLASSES } from "./Button";

describe("BUTTON_DEFAULT_ITEM_CLASSES", () => {
	// ZOR-407: "no page uses an arbitrary Tailwind value". These defaults ship to
	// every site, so a bracket here is worse than one in a page — it can't be
	// opted out of. Per-site tuning belongs in `itemClasses`, not a CSS var.
	it("uses only stock Tailwind scale steps", () => {
		for (const cls of Object.values(BUTTON_DEFAULT_ITEM_CLASSES)) {
			expect(cls).not.toMatch(/\[/);
		}
	});
});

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
