import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";

export const CateringConfig = z.object({
  notification_email: z.string().email().nullish(),
  minimum_notice_hours: z.number().int().nullish(),
  minimum_people_required: z.number().int().positive().nullish(),
  minimum_price: z.number().nonnegative().nullish(),
  does_cater: z.boolean().nullish(),
});

export const DeliveryConfig = z.object({
  does_deliver: z.boolean().nullish(),
  delivery_fee_cents: z.number().int().nullish(),
  max_delivery_radius_miles: z.number().nullish(),
  cents_per_mile: z.number().int().nullish(),
});

export const BulkDiscountConfig = z.object({
  maximum_percent_off: z.number().nonnegative().nullish(),
  steepness: z.number().nullish(),
  midpoint: z.number().nullish(),
  is_active: z.boolean().nullish(),
});

export const franchiseFeatureConfigs = {
  catering: CateringConfig,
  delivery: DeliveryConfig,
  catering_bulk_discount: BulkDiscountConfig,
} as const;

export type FranchiseFeatureId = keyof typeof franchiseFeatureConfigs;
export type FranchiseFeatureConfig<T extends FranchiseFeatureId> = z.infer<
  (typeof franchiseFeatureConfigs)[T]
>;

export async function getFranchiseFeatureConfig<T extends FranchiseFeatureId>(
  supabase: SupabaseClient,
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
  supabase: SupabaseClient,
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
  supabase: SupabaseClient,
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
