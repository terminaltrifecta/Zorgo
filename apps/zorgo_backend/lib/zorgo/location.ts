/**
 * Zorgo-specific location utilities used across multiple applications
 * These functions contain business logic specific to Zorgo's location management
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export async function getStripeAccountIdForLocationStaging(
  supabase: SupabaseClient,
  locationId: string
): Promise<string> {
  try {
    const { data: locationData, error: locationError } = await supabase
      .schema("staging")
      .from("locations")
      .select("stripe_account_id")
      .eq("location_id", locationId)
      .single();

    console.log("locationId", locationId);
    console.log("locationData", locationData);
    console.log("locationError", locationError);

    if (locationError) throw locationError;

    if (!locationData || !locationData.stripe_account_id) {
      throw new Error(
        `Stripe account not found for location ID: ${locationId}`
      );
    }

    return locationData.stripe_account_id;
  } catch (err: any) {
    console.error("Error fetching Stripe Account ID (staging):", err.message);
    throw new Error(`Failed to fetch Stripe account ID - ${err.message}`);
  }
}

export async function getStripeAccountIdForLocation(
  supabase: SupabaseClient,
  locationId: string
): Promise<string> {
  try {
    const { data: locationData, error: locationError } = await supabase
      .from("locations")
      .select("stripe_account_id")
      .eq("location_id", locationId)
      .single();

    if (locationError) throw locationError;

    if (!locationData || !locationData.stripe_account_id) {
      throw new Error(
        `Stripe account not found for location ID: ${locationId}`
      );
    }

    return locationData.stripe_account_id;
  } catch (err: any) {
    console.error("Error fetching Stripe Account ID:", err.message);
    throw new Error(`Failed to fetch Stripe account ID - ${err.message}`);
  }
}
