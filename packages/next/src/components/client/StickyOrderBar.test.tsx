import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

let pathname = "/";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

const { StickyOrderBar, stickyOrderBarHidden } = await import("./StickyOrderBar");

const html = (path: string, props = {}) => {
	pathname = path;
	return renderToStaticMarkup(<StickyOrderBar {...props} />);
};

describe("stickyOrderBarHidden", () => {
	it("hides the route itself and everything under it", () => {
		expect(stickyOrderBarHidden("/checkout", ["/checkout"])).toBe(true);
		expect(stickyOrderBarHidden("/checkout/success", ["/checkout"])).toBe(true);
	});

	it("does not hide a route that merely shares a prefix", () => {
		expect(stickyOrderBarHidden("/checkout-help", ["/checkout"])).toBe(false);
	});

	it("shows on an unknown pathname", () => {
		expect(stickyOrderBarHidden(null, ["/checkout"])).toBe(false);
	});
});

describe("StickyOrderBar", () => {
	it("renders nothing on checkout, so it cannot cover the submit button", () => {
		expect(html("/checkout")).toBe("");
	});

	it("renders the CTA elsewhere", () => {
		const markup = html("/");
		expect(markup).toContain('href="/menu"');
		expect(markup).toContain("Start your order");
	});

	it("takes a custom target and label", () => {
		const markup = html("/", { href: "/order", label: "Order pickup" });
		expect(markup).toContain('href="/order"');
		expect(markup).toContain("Order pickup");
	});

	it("honours a site's own hidden routes", () => {
		expect(html("/menu", { hideOn: ["/menu"] })).toBe("");
	});
});
