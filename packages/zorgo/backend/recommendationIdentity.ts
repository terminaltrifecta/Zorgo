import { SupabaseClient } from "@supabase/supabase-js";

const CUSTOMER_KEY_REGEX = /^customer:(\d+)$/i;
const PHONE_KEY_REGEX = /^phone:(.+)$/i;
const ANONYMOUS_KEY_PREFIX = "anon_";

export type RecommendationIdentitySource =
  | "customer"
  | "anonymous_stitch"
  | "phone_lookup"
  | "passthrough";

export interface ResolvedRecommendationIdentity {
  requestedUserKey: string;
  effectiveUserKey: string;
  resolutionSource: RecommendationIdentitySource;
  resolvedUserKey?: string;
}

function parsePositiveInteger(value: unknown): number | null {
  if (typeof value === "number" && Number.isInteger(value) && value > 0) {
    return value;
  }

  if (typeof value === "string" && /^\d+$/.test(value.trim())) {
    const parsed = Number.parseInt(value, 10);
    return parsed > 0 ? parsed : null;
  }

  return null;
}

function normalizePhoneDigits(value: string): string | null {
  const digits = value.replace(/\D/g, "");
  return digits.length >= 7 ? digits : null;
}

function formatCustomerKey(customerId: number): string {
  return `customer:${customerId}`;
}

function formatPhoneKey(digits: string): string {
  return `phone:${digits}`;
}

function phoneLookupCandidates(digits: string): number[] {
  const candidates = new Set<number>();
  const raw = Number.parseInt(digits, 10);

  if (Number.isSafeInteger(raw)) {
    candidates.add(raw);
  }

  if (digits.length === 10) {
    const withCountryCode = Number.parseInt(`1${digits}`, 10);
    if (Number.isSafeInteger(withCountryCode)) {
      candidates.add(withCountryCode);
    }
  }

  if (digits.length === 11 && digits.startsWith("1")) {
    const withoutCountryCode = Number.parseInt(digits.slice(1), 10);
    if (Number.isSafeInteger(withoutCountryCode)) {
      candidates.add(withoutCountryCode);
    }
  }

  return [...candidates];
}

async function stitchAnonymousUser(
  supabase: SupabaseClient,
  anonymousId: string,
  locationId: number,
): Promise<number | null> {
  const fetchCustomerId = async (scopedLocationId?: number) => {
    let query = supabase
      .from("interactions")
      .select("customer_id, timestamp")
      .eq("anonymous_id", anonymousId)
      .not("customer_id", "is", null)
      .order("timestamp", { ascending: false })
      .limit(1);

    if (scopedLocationId != null) {
      query = query.eq("location_id", scopedLocationId);
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(
        `Failed to stitch anonymous recommendation identity: ${error.message}`,
      );
    }

    return parsePositiveInteger(data?.[0]?.customer_id);
  };

  return (await fetchCustomerId(locationId)) ?? (await fetchCustomerId());
}

async function resolvePhoneCustomer(
  supabase: SupabaseClient,
  phoneDigits: string,
): Promise<number | null> {
  const candidates = phoneLookupCandidates(phoneDigits);
  if (candidates.length === 0) {
    return null;
  }

  const { data, error } = await supabase
    .from("customers")
    .select("customer_id")
    .in("phone_number", candidates)
    .order("customer_id", { ascending: false })
    .limit(1);

  if (error) {
    throw new Error(
      `Failed to resolve phone recommendation identity: ${error.message}`,
    );
  }

  return parsePositiveInteger(data?.[0]?.customer_id);
}

export async function resolveRecommendationIdentity(
  supabase: SupabaseClient,
  {
    userKey,
    locationId,
  }: {
    userKey: string;
    locationId: number;
  },
): Promise<ResolvedRecommendationIdentity> {
  const trimmedUserKey = userKey.trim();

  const customerMatch = CUSTOMER_KEY_REGEX.exec(trimmedUserKey);
  if (customerMatch) {
    const effectiveUserKey = formatCustomerKey(
      Number.parseInt(customerMatch[1], 10),
    );
    return {
      requestedUserKey: userKey,
      effectiveUserKey,
      resolvedUserKey: effectiveUserKey,
      resolutionSource: "customer",
    };
  }

  if (trimmedUserKey.startsWith(ANONYMOUS_KEY_PREFIX)) {
    const customerId = await stitchAnonymousUser(
      supabase,
      trimmedUserKey,
      locationId,
    );

    if (customerId != null) {
      const effectiveUserKey = formatCustomerKey(customerId);
      return {
        requestedUserKey: userKey,
        effectiveUserKey,
        resolvedUserKey: effectiveUserKey,
        resolutionSource: "anonymous_stitch",
      };
    }
  }

  const phoneMatch = PHONE_KEY_REGEX.exec(trimmedUserKey);
  const phoneDigits = normalizePhoneDigits(phoneMatch?.[1] ?? trimmedUserKey);
  if (phoneDigits) {
    const customerId = await resolvePhoneCustomer(supabase, phoneDigits);
    if (customerId != null) {
      const effectiveUserKey = formatCustomerKey(customerId);
      return {
        requestedUserKey: userKey,
        effectiveUserKey,
        resolvedUserKey: effectiveUserKey,
        resolutionSource: "phone_lookup",
      };
    }

    return {
      requestedUserKey: userKey,
      effectiveUserKey: formatPhoneKey(phoneDigits),
      resolutionSource: "passthrough",
    };
  }

  return {
    requestedUserKey: userKey,
    effectiveUserKey: trimmedUserKey,
    resolutionSource: "passthrough",
  };
}
