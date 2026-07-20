import type { Franchise } from "@zorgo/universal";
import { supabase } from "./clients";
import { cached } from "./cache";

const LOCATION_TTL = 60 * 60 * 24; // 24 hours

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
