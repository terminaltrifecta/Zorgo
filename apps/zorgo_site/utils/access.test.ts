import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PAGE_ROUTES, firstAllowedPage, pageCapability } from "./access";

const dashboard = path.resolve(__dirname, "../app/(dashboard)");

describe("pageCapability", () => {
	it("maps a route to the capability named after its first segment", () => {
		expect(pageCapability("/menu")).toBe("ztech.page.menu");
		expect(pageCapability("/catering/settings")).toBe("ztech.page.catering");
		expect(pageCapability("/ingredient-inventory")).toBe(
			"ztech.page.ingredient-inventory",
		);
	});

	it("returns null for routes that are not gated", () => {
		expect(pageCapability("/")).toBeNull();
		expect(pageCapability("/about")).toBeNull();
		expect(pageCapability("/auth/login")).toBeNull();
		expect(pageCapability("/onboarding")).toBeNull();
	});
});

describe("firstAllowedPage", () => {
	it("sends a role to the first page it holds", () => {
		expect(firstAllowedPage({ ztechRole: "owner" })).toBe("/franchises");
		expect(firstAllowedPage({ ztechRole: "staff" })).toBe("/franchises");
	});

	it("skips pages the role lacks", () => {
		expect(
			firstAllowedPage({
				ztechRole: "staff",
				overrides: { revoke: ["ztech.page.franchises", "ztech.page.locations"] },
			}),
		).toBe("/performance");
	});

	it("is null when the user holds no pages, so callers do not loop", () => {
		expect(firstAllowedPage({})).toBeNull();
		expect(
			firstAllowedPage({
				ztechRole: "staff",
				overrides: {
					revoke: [
						"ztech.page.franchises",
						"ztech.page.locations",
						"ztech.page.performance",
						"ztech.page.orders",
						"ztech.page.catering",
						"ztech.page.receipts",
					],
				},
			}),
		).toBeNull();
	});
});

describe("page capabilities line up with the app router", () => {
	it.each(PAGE_ROUTES)("%s has a dashboard route", (route) => {
		expect(existsSync(path.join(dashboard, route))).toBe(true);
	});
});
