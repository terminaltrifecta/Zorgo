import { FranchiseBranding } from "@zorgo/universal";
import { fetchFranchiseBranding } from "@zorgo/backend";
import { supabase } from "./clients";

export async function fetchStyles(franchiseId: number): Promise<FranchiseBranding | null> {

    const { franchise, branding } = await fetchFranchiseBranding(franchiseId, supabase);

    return franchise ? branding : null;

}
