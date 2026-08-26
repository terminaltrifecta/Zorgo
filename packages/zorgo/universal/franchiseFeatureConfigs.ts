import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "./utils";
import { CONTACT_CATEGORIES, type ContactCategory } from "./schemas/userSettingsSchema";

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
  preferred_time: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/, "expected HH:mm:ss")
    .nullish(),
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
  delivery_fee_cents: z.number().int().nullish(),
  max_delivery_radius_miles: z.number().nullish(),
  cents_per_mile: z.number().int().nullish(),
});

// Built-in slots (careers, questions) are capability + opt-in routed — `enabled` just
// turns the endpoint on or off for this franchise, `email`/`label` are ignored for them.
// Any other key is a franchise-specific custom slot (Zestia's "food_truck") — a plain
// named inbox, no capability, no opt-in. Deliberately not a full field-schema system —
// see ZOR-401 for why that's out of scope until a second franchise needs one.
export const ContactFormSlot = z.object({
  key: z.string().min(1),
  enabled: z.boolean().default(true),
  email: z.email().nullish(),
  label: z.string().nullish(),
});

export const ContactConfig = z.object({
  forms: z.array(ContactFormSlot).nullish(),
});

export const CateringBulkDiscountConfig = z.object({
  is_active: z.boolean().nullish(),
  full_discount_at: z.number().int().positive().nullish(),
  maximum_percent_off: z.number().min(0).max(1).nullish(),
});

export const franchiseFeatureConfigs = {
  catering: CateringConfig,
  delivery: DeliveryConfig,
  contact: ContactConfig,
  catering_bulk_discount: CateringBulkDiscountConfig,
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

const isContactCategory = (key: string): key is ContactCategory =>
  (CONTACT_CATEGORIES as readonly string[]).includes(key);

export type ResolvedContactSlot =
  | { key: ContactCategory; kind: "capability" }
  | { key: string; kind: "custom"; email: string; label: string | null };

/**
 * A built-in category (careers, questions) resolves even with no config row at all —
 * capability + opt-in is the gate, not this config. A custom slot only exists once it
 * carries a configured email; an unconfigured custom key is the same as no slot.
 */
export function resolveContactSlot(
  key: string,
  config: FranchiseFeatureConfig<"contact"> | null,
): ResolvedContactSlot | null {
  const override = config?.forms?.find((f) => f.key === key);
  if (override?.enabled === false) return null;

  if (isContactCategory(key)) return { key, kind: "capability" };

  if (!override?.email) return null;
  return { key, kind: "custom", email: override.email, label: override.label ?? null };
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
