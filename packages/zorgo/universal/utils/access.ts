import type { SupabaseClient } from "@supabase/supabase-js";
import { reducePermissions, type ResolvedAccess } from "../capabilities";

/** No role anywhere — the starting point for a signed-out or unpermissioned user. */
export const NO_ACCESS: ResolvedAccess = {
	franchiseIds: [],
	locationIds: [],
	fullAccessFranchiseIds: [],
};

/**
 * A user's roles and capability overrides. The one read of `permissions_scoped`
 * — middleware, AuthStore and the gateway all come through here.
 */
export async function resolveAccess(
	supabase: SupabaseClient,
	userId: string,
): Promise<ResolvedAccess> {
	// scope is null for rows the view can't classify (legacy device roles). They
	// carry no role, and reducePermissions takes the last row per scope, so one
	// of them landing after a real row would blank out a live franchise role.
	const { data } = await supabase
		.from("permissions_scoped")
		.select("scope, scope_info")
		.eq("user_id", userId)
		.not("scope", "is", null);

	return reducePermissions(data ?? []);
}
