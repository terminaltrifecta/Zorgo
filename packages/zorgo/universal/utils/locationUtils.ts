import { SupabaseClient } from "@supabase/supabase-js";
import { supabase as defaultSupabase } from "./supabase";
import { Franchise } from "index";

export async function getFranchiseIdForLocation(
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
