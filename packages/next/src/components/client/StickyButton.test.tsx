import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

let pathname = "/";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

const { StickyButton, isStickyRoute, STICKY_BUTTON_DEFAULT_BAR_CLASS } =
	await import("./StickyButton");

const html = (path: string, props: Record<string, unknown> = {}) => {
	pathname = path;
	return renderToStaticMarkup(
		<StickyButton href="/menu" {...props}>
			Order online
		</StickyButton>,
	);
};

describe("isStickyRoute", () => {
	it("pins everywhere when no routes are named", () => {
		expect(isStickyRoute("/menu", undefined)).toBe(true);
	});

	it("pins nowhere on an empty list", () => {
		expect(isStickyRoute("/", [])).toBe(false);
	});

	it("matches the home route exactly, not as a prefix of everything", () => {
		expect(isStickyRoute("/", ["/"])).toBe(true);
		expect(isStickyRoute("/menu", ["/"])).toBe(false);
	});

	it("matches a named route and its subtree, but not a prefix neighbour", () => {
		expect(isStickyRoute("/menu", ["/menu"])).toBe(true);
		expect(isStickyRoute("/menu/gyro", ["/menu"])).toBe(true);
		expect(isStickyRoute("/menu-help", ["/menu"])).toBe(false);
	});

	it("does not pin on an unknown pathname", () => {
		expect(isStickyRoute(null, ["/"])).toBe(false);
	});
});

describe("StickyButton", () => {
	it("pins to the bottom on a sticky route, full-width below sm", () => {
		const markup = html("/", { stickyOn: ["/"] });
		expect(markup).toContain("fixed inset-x-0 bottom-0");
		expect(markup).toContain("w-full sm:w-fit");
	});

	it("is an ordinary capped button off the sticky routes", () => {
		const markup = html("/menu", { stickyOn: ["/"] });
		expect(markup).not.toContain("fixed inset-x-0");
		expect(markup).toContain("w-fit");
		expect(markup).not.toContain("w-full");
	});

	it("ignores a caller's width — pinned is full, inline is capped", () => {
		expect(html("/", { stickyOn: ["/"], width: "auto" })).toContain(
			"w-full sm:w-fit",
		);
	});

	it("reserves the bar's height by default and drops it on request", () => {
		expect(html("/", { stickyOn: ["/"] })).toContain("h-20 sm:hidden");
		expect(html("/", { stickyOn: ["/"], spacer: false })).not.toContain(
			"h-20 sm:hidden",
		);
	});

	it("carries the button's own props through either way", () => {
		expect(html("/", { stickyOn: ["/"] })).toContain('href="/menu"');
		expect(html("/other", { stickyOn: ["/"] })).toContain("Order online");
	});

	// ZOR-407: the bar ships to every site, so an arbitrary value here cannot be
	// opted out of. Per-site tuning belongs in `itemClasses.bar`.
	it("uses only stock Tailwind scale steps", () => {
		expect(STICKY_BUTTON_DEFAULT_BAR_CLASS).not.toMatch(/\[/);
	});
});
