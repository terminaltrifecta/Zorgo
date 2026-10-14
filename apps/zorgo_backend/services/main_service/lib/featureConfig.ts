import {
    getFranchiseFeatureConfig,
    type FranchiseFeatureConfig,
} from "@zorgo/universal/franchiseFeatureConfigs";
import { supabase } from "./clients";

/**
 * The subset of franchise_feature_config that is safe to ship to a browser.
 *
 * The full catering config carries `notification_emails` — staff addresses — and
 * the `contact` config carries a named inbox per form slot. Neither is public
 * site data, and this payload gets written into a site's lib/generated/ at
 * prebuild and served in its JS bundle. So the shape is an allowlist, not a
 * delete-list: a key added to CateringConfig later is invisible here until
 * someone deliberately adds it, which is the failure direction we want.
 *
 * `contact` is not exposed at all — nothing on a site needs it. Slot resolution
 * happens server-side in routes/contact when a form is actually submitted.
 */
export interface PublicFeatureConfig {
    catering: Omit<FranchiseFeatureConfig<"catering">, "notification_emails"> | null;
    catering_bulk_discount: FranchiseFeatureConfig<"catering_bulk_discount"> | null;
    food_truck: FranchiseFeatureConfig<"food_truck"> | null;
    // No staff-only fields on this one — the whole row is public, unlike catering.
    ordering: FranchiseFeatureConfig<"ordering"> | null;
}

export async function fetchPublicFeatureConfig(
    franchiseId: number,
): Promise<PublicFeatureConfig> {
    const [catering, bulkDiscount, foodTruck, ordering] = await Promise.all([
        getFranchiseFeatureConfig(franchiseId, "catering", supabase),
        getFranchiseFeatureConfig(franchiseId, "catering_bulk_discount", supabase),
        getFranchiseFeatureConfig(franchiseId, "food_truck", supabase),
        getFranchiseFeatureConfig(franchiseId, "ordering", supabase),
    ]);

    return {
        catering: catering && publicCateringConfig(catering),
        catering_bulk_discount: bulkDiscount,
        food_truck: foodTruck,
        ordering,
    };
}

/** Exported for the test — the allowlist is the whole security property here. */
export function publicCateringConfig(
    config: FranchiseFeatureConfig<"catering">,
): PublicFeatureConfig["catering"] {
    return {
        does_cater: config.does_cater ?? null,
        minimum_notice_hours: config.minimum_notice_hours ?? null,
        minimum_people_required: config.minimum_people_required ?? null,
        minimum_price: config.minimum_price ?? null,
        preferred_time: config.preferred_time ?? null,
        sections: config.sections ?? null,
    };
}
