import { describe, it, expect } from "vitest";
import { isNavLinkActive } from "./NavLink";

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
