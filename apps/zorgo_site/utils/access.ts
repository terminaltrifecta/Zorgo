import { reducePermissions, type PermissionRow, type ResolvedAccess } from "@zorgo";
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
