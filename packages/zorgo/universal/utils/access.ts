import type { SupabaseClient } from "@supabase/supabase-js";
import { reducePermissions, type ResolvedAccess } from "../capabilities";

/** No role anywhere — the starting point for a signed-out or unpermissioned user. */
export const NO_ACCESS: ResolvedAccess = {
	franchises: {},
	franchiseIds: [],
	locationIds: [],
	fullAccessFranchiseIds: [],
};

/**
 * A user's roles and capability overrides. The one read of `permissions` —
 * middleware, AuthStore and the gateway all come through here.
 */
export async function resolveAccess(
	supabase: SupabaseClient,
	userId: string,
): Promise<ResolvedAccess> {
	const { data } = await supabase
		.from("permissions")
		.select("user_id, franchise_id, role, portal_role, location_ids, overrides")
		.eq("user_id", userId);

	return reducePermissions(data ?? []);
}
