import type { SupabaseClient } from "@supabase/supabase-js";

type ServerIds = {
	anonymous_id?: string;
	customer_id?: string;
	franchise_id?: string;
	location_id?: string | number;
};

/**
 * @deprecated Legacy `interactions` insert — replaced by `POST /events` via `createBackendLog`.
 * Insert body disabled; signature kept until callers are migrated.
 */
export function trackServerInteraction(
	supabase: SupabaseClient,
	eventName: string,
	projectId: string,
	content: Record<string, unknown>,
	ids?: ServerIds,
): void {
	// void supabase.from("interactions").insert({
	// 	event_name: eventName,
	// 	timestamp: new Date().toISOString(),
	// 	project_id: projectId,
	// 	session_id: "server",
	// 	anonymous_id: ids?.anonymous_id,
	// 	customer_id: ids?.customer_id,
	// 	franchise_id: ids?.franchise_id,
	// 	location_id: ids?.location_id,
	// 	properties: {
	// 		content,
	// 	},
	// });
}
