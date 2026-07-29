import { latLngToCell } from "h3-js";
import { H3_RESOLUTION, hasAccess } from "@zorgo/universal";
import type { Franchise } from "@zorgo/universal";
import { supabase } from "./clients";
import { cached } from "./cache";

const LOCATION_TTL = 60 * 60 * 24; // 24 hours

/**
 * Tenant check for a location the caller named. A franchise-scoped token reaches
 * every location under it without listing them, so a miss on `locationIds` costs
 * one lookup to resolve the location's franchise — skipped when the token has no
 * franchises to match against.
 */
export async function canReachLocation(
	locationId: number,
	auth: Parameters<typeof hasAccess>[0],
): Promise<boolean> {
	if (hasAccess(auth, { locationId })) return true;
	if (!auth?.franchiseIds?.length) return false;

	const { data, error } = await supabase
		.from("locations")
		.select("franchise_id")
		.eq("location_id", locationId)
		.maybeSingle();
	if (error) throw error;

	return hasAccess(auth, { franchiseId: data?.franchise_id ?? null });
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