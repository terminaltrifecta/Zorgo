import { latLngToCell } from "h3-js";
import { H3_RESOLUTION } from "@zorgo/universal";
import { supabase } from "./clients";
import { cached } from "./cache";

const LOCATION_TTL = 60 * 60 * 24; // 24 hours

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