import { describe, it, expect } from "vitest";
import { isNavLinkActive, NAV_LINK_DEFAULT_ITEM_CLASSES } from "./NavLink";

describe("NAV_LINK_DEFAULT_ITEM_CLASSES", () => {
	// ZOR-407: "no page uses an arbitrary Tailwind value". These defaults ship to
	// every site, so a bracket here is worse than one in a page — it can't be
	// opted out of. Per-site tuning belongs in `itemClasses`, not a CSS var.
	it("uses only stock Tailwind scale steps", () => {
		for (const cls of Object.values(NAV_LINK_DEFAULT_ITEM_CLASSES)) {
			expect(cls).not.toMatch(/\[/);
		}
	});
});

describe("isNavLinkActive", () => {
	it("matches the home link only on the exact root path", () => {
		expect(isNavLinkActive("/", "/")).toBe(true);
		expect(isNavLinkActive("/menu", "/")).toBe(false);
	});

	it("matches a link exactly", () => {
		expect(isNavLinkActive("/menu", "/menu")).toBe(true);
	});

	it("matches a link on its own sub-pages", () => {
		expect(isNavLinkActive("/menu/gyro", "/menu")).toBe(true);
	});

	it("does not match a different top-level section that merely shares a prefix", () => {
		expect(isNavLinkActive("/menutation", "/menu")).toBe(false);
	});

	it("does not match an unrelated page", () => {
		expect(isNavLinkActive("/about", "/menu")).toBe(false);
	});
});
