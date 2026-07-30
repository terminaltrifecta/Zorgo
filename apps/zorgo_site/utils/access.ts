import {
	CAPABILITIES,
	canPage,
	type PageCapability,
	type ResolvedAccess,
} from "@zorgo/universal/capabilities";

const PAGE_PREFIX = "ztech.page.";

/** Every gated dashboard route, in the order capabilities are declared. */
export const PAGE_ROUTES = CAPABILITIES.filter((c) =>
	c.startsWith(PAGE_PREFIX),
).map((c) => `/${c.slice(PAGE_PREFIX.length)}`);

/**
 * The capability gating a route, or null if the route isn't gated (marketing,
 * auth, the public catering confirmation). Page ids are the route's first
 * segment, so adding a page to CAPABILITIES is the whole wiring.
 */
export function pageCapability(pathname: string): PageCapability | null {
	const capability = `${PAGE_PREFIX}${pathname.split("/")[1] ?? ""}`;
	return (CAPABILITIES as readonly string[]).includes(capability)
		? (capability as PageCapability)
		: null;
}

/**
 * Where to send someone who lands on a page they lack. Picks the first page
 * they do hold, so the target is always reachable and the redirect can't loop.
 * Null when they hold no pages at all — callers decide, because sending them
 * back to onboarding is a loop for anyone already there.
 */
export function firstAllowedPage(
	access: Pick<ResolvedAccess, "portalRole" | "franchises">,
): string | null {
	return PAGE_ROUTES.find((r) => canPage(access, pageCapability(r)!)) ?? null;
}
