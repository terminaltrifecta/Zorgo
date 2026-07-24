import {
	CAPABILITIES,
	can,
	reducePermissions,
	type Capability,
	type PermissionRow,
	type ResolvedAccess,
} from "@zorgo/universal/capabilities";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * The current user's roles + capability overrides, read from their
 * `permissions` rows via the Supabase session. Works with either the client
 * supabase or a server component's `createServerSupabase()`, so both can gate
 * pages and UI with `can(access, ...)` from `@zorgo`.
 */
export async function getUserAccess(
	supabase: SupabaseClient,
	userId: string,
): Promise<ResolvedAccess> {
	const { data } = await supabase
		.from("permissions_scoped")
		.select("id, user_id, scope, scope_info")
		.eq("user_id", userId);
	return reducePermissions((data ?? []) as PermissionRow[]);
}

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
export function pageCapability(pathname: string): Capability | null {
	const capability = `${PAGE_PREFIX}${pathname.split("/")[1] ?? ""}`;
	return (CAPABILITIES as readonly string[]).includes(capability)
		? (capability as Capability)
		: null;
}

/**
 * Where to send someone who lands on a page they lack. Picks the first page
 * they do hold, so the target is always reachable and the redirect can't loop.
 * Null when they hold no pages at all — callers decide, because sending them
 * back to onboarding is a loop for anyone already there.
 */
export function firstAllowedPage(
	access: Pick<ResolvedAccess, "ztechRole" | "portalRole" | "overrides">,
): string | null {
	return PAGE_ROUTES.find((r) => can(access, pageCapability(r)!)) ?? null;
}
