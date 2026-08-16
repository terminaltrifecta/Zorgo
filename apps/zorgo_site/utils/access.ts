import {
	CAPABILITIES,
	authorize,
	type Access,
	type CapabilityOverrides,
	type FranchiseRole,
	type PageCapability,
} from "@zorgo/universal/capabilities";
import { apiFetch } from "@zorgo/universal/utils/api";

export interface GrantChanges {
	role?: FranchiseRole;
	location_ids?: number[] | null;
	overrides?: CapabilityOverrides;
}

/**
 * Edits a permissions row in place. PATCH rather than POST because POST replaces the
 * row — dropping the overrides it doesn't carry — and emails the user about it.
 */
export function updateGrant(
	userId: string,
	franchiseId: number,
	changes: GrantChanges,
) {
	return apiFetch("/invites", {
		method: "PATCH",
		body: JSON.stringify({
			user_id: userId,
			franchise_id: franchiseId,
			...changes,
		}),
	});
}

/**
 * The same call, but a failure throws the server's own message. Modals use this: the
 * one holding the edits stays open, which is the only copy of them.
 */
export async function saveGrant(
	userId: string,
	franchiseId: number,
	changes: GrantChanges,
) {
	const res = await updateGrant(userId, franchiseId, changes);
	if (res.ok) return;
	const body = await res.json().catch(() => null);
	throw new Error(body?.error ?? "Couldn't save changes.");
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
export function firstAllowedPage(access: Access): string | null {
	return PAGE_ROUTES.find((r) => authorize(access, { capability: pageCapability(r)! })) ?? null;
}
