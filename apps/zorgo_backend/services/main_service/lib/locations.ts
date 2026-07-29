import { latLngToCell } from "h3-js";
import { H3_RESOLUTION, hasAccess } from "@zorgo/universal";
import type { Franchise } from "@zorgo/universal";
import { supabase } from "./clients";
import { cached } from "./cache";

const LOCATION_TTL = 60 * 60 * 24; // 24 hours

/**
 * The franchise a location belongs to — the lookup that turns a location-scoped
 * request into something the per-franchise role map can answer. Cached: a
 * location does not change hands. Null means the location does not exist, which
 * every caller must read as "no access" rather than "unknown".
 */
export function franchiseOfLocation(locationId: number): Promise<number | null> {
	return cached(`location:franchise:${locationId}`, LOCATION_TTL, async () => {
		const { data, error } = await supabase
			.from("locations")
			.select("franchise_id")
			.eq("location_id", locationId)
			.maybeSingle();
		if (error) throw error;
		return data?.franchise_id ?? null;
	});
}

/**
 * Tenant check for a location the caller named. A franchise-scoped token reaches
 * every location under it without listing them, so a miss on `locationIds` falls
 * back to the location's franchise — skipped when the token has no franchises to
 * match against.
 */
export async function canReachLocation(
	locationId: number,
	auth: Parameters<typeof hasAccess>[0],
): Promise<boolean> {
	if (hasAccess(auth, { locationId })) return true;
	if (!auth?.franchiseIds?.length) return false;

	return hasAccess(auth, { franchiseId: await franchiseOfLocation(locationId) });
}

export function fetchFranchise(franchiseId: number): Promise<Franchise> {
	return cached(`franchise:${franchiseId}`, LOCATION_TTL, async () => {
		const { data, error } = await supabase
			.from("franchises")
			.select("*")
			.eq("franchise_id", franchiseId)
			.single();
		if (error) throw error;
		return data;
	});
}

export function fetchLocation(locationId: number): Promise<{ stripe_account_id: string | null }> {
	return cached(`location:${locationId}`, LOCATION_TTL, async () => {
		const { data, error } = await supabase
			.from("locations")
			.select("stripe_account_id")
			.eq("location_id", locationId)
			.single();
		if (error) throw error;
		return data;
	});
}

// No locations.block_id column — resolved via latLngToCell here instead.
export function fetchAllLocationBlocks() {
	return cached("locations:blocks", LOCATION_TTL, async () => {
		const { data, error } = await supabase
			.from("locations")
			.select("location_id, name, address, lat, lng, franchise_id, franchises(name)")
			.not("lat", "is", null)
			.not("lng", "is", null);
		if (error) throw error;
		return (data ?? []).map((loc) => ({ ...loc, block_id: latLngToCell(loc.lat as number, loc.lng as number, H3_RESOLUTION) }));
	});
}