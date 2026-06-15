import { SupabaseClient } from "@supabase/supabase-js";
import { supabase as defaultSupabase } from "./supabase";
import { Franchise } from "../interfaces";

export async function getFranchiseForLocation(
	locationId: number,
	supabaseOverride?: SupabaseClient,
): Promise<Franchise> {
	const supabase = supabaseOverride || defaultSupabase;

	const { data: location, error } = await supabase
		.from("locations")
		.select("franchise_id")
		.eq("location_id", locationId)
		.single();

	if (error || !location) {
		throw new Error("Failed to fetch location");
	}

	const { data: franchise, error: franchiseError } = await supabase
		.from("franchises")
		.select("*")
		.eq("franchise_id", location.franchise_id)
		.single();

	if (franchiseError || !franchise) {
		throw new Error("Failed to fetch franchise");
	}

	return franchise;
}

export async function getLocationsForFranchise(
	franchiseId: number,
	supabaseOverride?: SupabaseClient,
): Promise<number[]> {
	const supabase = supabaseOverride || defaultSupabase;

	const { data: locations, error: locationsError } = await supabase
		.from("locations")
		.select("location_id")
		.eq("franchise_id", franchiseId);

	if (locationsError) {
		throw new Error("Failed to fetch locations");
	}

	return locations?.map((l) => l.location_id) ?? [];
}

export async function getSiblingLocations(
	locationId: number,
	supabaseOverride?: SupabaseClient,
): Promise<number[]> {
	const supabase = supabaseOverride || defaultSupabase;

	const franchise = await getFranchiseForLocation(locationId, supabase);

	const locations = await getLocationsForFranchise(
		franchise.franchise_id,
		supabase,
	);

	return locations;
}
