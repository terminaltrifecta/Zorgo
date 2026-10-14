import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "./utils";
import { CONTACT_CATEGORIES, type ContactCategory } from "./schemas/userSettingsSchema";

export const CateringNotificationRecipient = z.object({
  email: z.email(),
  location_id: z.number().int().nullish(), // null = forward orders from all locations
});

/**
 * The tabs across the top of a site's catering form. A "bar" is one per-person
 * catering item (Gyro Bar, Greek Nacho Bar) rendered with its own rules. "extras"
 * is the a-la-carte tab: standalone items priced per unit, plus `addon_rules` —
 * optional rules that live on a bar item (extra feta) but render here instead of
 * in that bar's tab. Config, not derived from the menu, because the extras mix
 * non-catering items with rules borrowed from a bar.
 */
const CateringBarSection = z.object({
  key: z.string().min(1),
  label: z.string().min(1),
  type: z.literal("bar"),
  base_item_id: z.number().int(),
});

const CateringExtrasSection = z.object({
  key: z.string().min(1),
  label: z.string().min(1),
  type: z.literal("extras"),
  items: z.array(z.number().int()).default([]),
  addon_rules: z
    .array(z.object({ base_item_id: z.number().int(), rule_id: z.number().int() }))
    .default([]),
  // People one unit of an item feeds, by item_id, when it isn't one (a lemonade
  // jug serves 5). Sizes the "Add for N" default off the headcount.
  serves: z.record(z.string(), z.number().positive()).default({}),
});

export const CateringSection = z.discriminatedUnion("type", [
  CateringBarSection,
  CateringExtrasSection,
]);

const CateringConfigShape = z.object({
  sections: z
    .array(CateringSection)
    .refine((s) => new Set(s.map((x) => x.key)).size === s.length, {
      message: "section keys must be unique",
    })
    .nullish(),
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
  opts?: { isCatering?: boolean; deliveryPaused?: boolean },
): boolean {
  if (opts?.deliveryPaused) return false;
  if (!config?.does_deliver) return false;
  if (config.catering_only) return opts?.isCatering ?? false;
  return true;
}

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

// Zestia's food truck. Every number the quote is priced from lives here so the
// site's estimate and main_service's quote email can't drift — they used to be
// duplicated constants in two repos (ZOR-272).
//
// `key` is the wire value and `label` is display: the form submits `key`, and
// pricing.ts looks up by `key`. Matching on the label is what let a rename price
// an add-on at $0 in the quote email, silently.
export const FoodTruckAddOn = z.object({
  key: z.string().min(1),
  label: z.string().min(1),
  description: z.string().nullish(),
  price_per_person_cents: z.number().int().nonnegative(),
});

// Deliberately required, not nullish, unlike every other config above: these are
// divisors and multipliers in a money path. A missing row means "no food truck"
// and is handled by the null config; a row that *exists* with a hole in it is a
// misconfiguration and should throw at parse rather than quote someone $0.
export const FoodTruckConfig = z.object({
  base_price_per_person_cents: z.number().int().nonnegative(),
  default_service_hours: z.number().int().positive(),
  additional_hour_rate_cents: z.number().int().nonnegative(),
  service_fee_percent: z.number().min(0).max(100),
  sales_tax_percent: z.number().min(0).max(100),
  minimum_booking_fee_cents: z.number().int().nonnegative(),
  date_hold_deposit_cents: z.number().int().nonnegative(),
  add_ons: z.array(FoodTruckAddOn).default([]),
}).refine(
  (c) => new Set(c.add_ons.map((a) => a.key)).size === c.add_ons.length,
  { message: "add_on keys must be unique" },
);

// Minimum lead time for a regular (non-catering) order's requested pickup time —
// sibling to catering's minimum_notice_hours, but in minutes since a regular
// order's notice window is commonly under an hour (Al Masgoof: 45min).
export const OrderingConfig = z.object({
  minimum_notice_minutes: z.number().int().nonnegative().nullish(),
});

// Which locale(s) a franchise's receipts/kitchen tickets print in — see PROJ-13.
// Absent/empty means English only. Values are keys into the generic
// `translations` table (table_name='base_items', field_name='name').
export const ReceiptsConfig = z.object({
  languages: z.array(z.string().min(1)).nullish(),
});

export const franchiseFeatureConfigs = {
  catering: CateringConfig,
  delivery: DeliveryConfig,
  contact: ContactConfig,
  catering_bulk_discount: CateringBulkDiscountConfig,
  food_truck: FoodTruckConfig,
  ordering: OrderingConfig,
  receipts: ReceiptsConfig,
} as const;

export type FranchiseFeatureId = keyof typeof franchiseFeatureConfigs;
export type FranchiseFeatureConfig<T extends FranchiseFeatureId> = z.infer<
  (typeof franchiseFeatureConfigs)[T]
>;

/**
 * `client` defaults to the shared **anon** client, which is the browser's only option.
 * Server-side callers must pass their service-role client instead: these rows carry
 * staff `notification_emails`, and the anon SELECT policy that made the default work
 * everywhere is being dropped (ZOR-421). Reading through anon on a server is also how
 * the staff list silently resolves empty when NEXT_PUBLIC_SUPABASE_URL points somewhere
 * else — see agent_service/scripts/replay-notifications.ts.
 */
export async function getFranchiseFeatureConfig<T extends FranchiseFeatureId>(
  franchiseId: number,
  feature: T,
  client: SupabaseClient = supabase,
): Promise<FranchiseFeatureConfig<T> | null> {
  const { data } = await client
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
