import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "./utils";

export const CateringNotificationRecipient = z.object({
  email: z.email(),
  location_id: z.number().int().nullish(), // null = forward orders from all locations
});

const CateringConfigShape = z.object({
  notification_emails: z.array(CateringNotificationRecipient).nullish(),
  minimum_notice_hours: z.number().int().nullish(),
  minimum_people_required: z.number().int().positive().nullish(),
  minimum_price: z.number().nonnegative().nullish(),
  does_cater: z.boolean().nullish(),
});

// ponytail: folds the legacy single `notification_email` into the array on read so
// catering notifications keep flowing before the manual backfill runs. Remove this
// preprocess (use CateringConfigShape directly) once every row is migrated —
// see supabase/migrations for the backfill.
export const CateringConfig = z.preprocess((raw) => {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const obj = raw as Record<string, unknown>;
    if (obj.notification_email && obj.notification_emails == null) {
      const { notification_email, ...rest } = obj;
      return { ...rest, notification_emails: [{ email: notification_email, location_id: null }] };
    }
  }
  return raw;
}, CateringConfigShape);

export const DeliveryConfig = z.object({
  does_deliver: z.boolean().nullish(),
  /** Narrows does_deliver to catering orders only. Absent/false = delivers on all orders. */
  catering_only: z.boolean().nullish(),
  delivery_fee_cents: z.number().int().nullish(),
  max_delivery_radius_miles: z.number().nullish(),
  cents_per_mile: z.number().int().nullish(),
  /** Quoted prep+drive minutes for delivery orders. Falls back to DELIVERY_PREP_MINUTES. */
  delivery_minutes: z.number().int().positive().nullish(),
});

/**
 * Single source of truth for "can this order be delivered". Callers should use this
 * rather than reading does_deliver/catering_only, so the rule stays in one place.
 */
export function isDeliveryAvailable(
  config: FranchiseFeatureConfig<"delivery"> | null | undefined,
  opts?: { isCatering?: boolean },
): boolean {
  if (!config?.does_deliver) return false;
  if (config.catering_only) return opts?.isCatering ?? false;
  return true;
}

export const franchiseFeatureConfigs = {
  catering: CateringConfig,
  delivery: DeliveryConfig,
} as const;

export type FranchiseFeatureId = keyof typeof franchiseFeatureConfigs;
export type FranchiseFeatureConfig<T extends FranchiseFeatureId> = z.infer<
  (typeof franchiseFeatureConfigs)[T]
>;

export async function getFranchiseFeatureConfig<T extends FranchiseFeatureId>(
  franchiseId: number,
  feature: T,
): Promise<FranchiseFeatureConfig<T> | null> {
  const { data } = await supabase
    .from("franchise_feature_config")
    .select("config")
    .eq("franchise_id", franchiseId)
    .eq("feature", feature)
    .maybeSingle();

  if (!data) return null;
  return franchiseFeatureConfigs[feature].parse(data.config) as FranchiseFeatureConfig<T>;
}

export async function upsertFranchiseFeatureConfig<T extends FranchiseFeatureId>(
  franchiseId: number,
  feature: T,
  config: FranchiseFeatureConfig<T>,
): Promise<void> {
  const { error } = await supabase
    .from("franchise_feature_config")
    .upsert({ franchise_id: franchiseId, feature, config }, { onConflict: "franchise_id,feature" });
  if (error) throw error;
}

export async function deleteFranchiseFeatureConfig(
  franchiseId: number,
  feature: FranchiseFeatureId,
): Promise<void> {
  const { error } = await supabase
    .from("franchise_feature_config")
    .delete()
    .eq("franchise_id", franchiseId)
    .eq("feature", feature);
  if (error) throw error;
}
