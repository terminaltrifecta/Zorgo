import { FranchiseBranding, parseBranding } from "@zorgo/universal";
import { supabase } from "./clients";

export async function fetchStyles(franchiseId: number): Promise<FranchiseBranding | null> {

    const { data, error } = await supabase
        .from("franchise_branding")
        .select("*")
        .eq("franchise_id", franchiseId)
        .single();

    if (error || !data) return null;

    return parseBranding(data);

}
