import type { SupabaseClient } from "@supabase/supabase-js";
import { parseBranding } from "../universal/brandingSchema";
import type { Franchise, FranchiseBranding } from "../universal/interfaces";

export interface FranchiseWithBranding {
	franchise: Franchise | null;
	/** What to call the franchise in front of a customer when the row is missing a name. */
	franchiseName: string;
	/** Never null — `parseBranding` fills defaults for a franchise with no design yet. */
	branding: FranchiseBranding;
}

/**
 * A franchise can hold several `franchise_branding` rows; `franchises.design_id` names the
 * live one. Reading the table by `franchise_id` picks an arbitrary row — or none at all,
 * since `maybeSingle` fails on multiple — so the lookup has to run through `design_id`.
 */
export async function fetchFranchiseBranding(
	franchiseId: number,
	supabase: SupabaseClient,
): Promise<FranchiseWithBranding> {
	const { data } = await supabase
		.from("franchises")
		.select("*, franchise_branding!franchises_design_id_fkey(*)")
		.eq("franchise_id", franchiseId)
		.maybeSingle();

	if (!data) {
		return { franchise: null, franchiseName: "Restaurant", branding: parseBranding(null) };
	}

	const { franchise_branding: row, ...franchise } = data as Record<string, any>;

	return {
		franchise: franchise as Franchise,
		franchiseName: (franchise.name as string | undefined) ?? "Restaurant",
		branding: parseBranding(Array.isArray(row) ? row[0] : row),
	};
}
