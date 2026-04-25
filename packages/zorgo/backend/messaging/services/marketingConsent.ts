import type {
	MarketingChannel,
	MarketingConsentStatus,
} from "../../../universal";
import { createBackendSupabase } from "../../supabase";

const supabase = createBackendSupabase("zorgo-backend-messaging");

type SupabaseClientLike = typeof supabase;

export const CHECKOUT_MARKETING_CHANNELS: MarketingChannel[] = ["sms", "email"];

function normalizePhoneNumber(phoneNumber: string): string {
	return phoneNumber.replace(/\D/g, "");
}

export async function getFranchiseIdForLocation(params: {
	locationId: number;
	supabaseClient?: SupabaseClientLike;
}): Promise<number | null> {
	const { locationId, supabaseClient = supabase } = params;

	const { data, error } = await supabaseClient
		.from("locations")
		.select("franchise_id")
		.eq("location_id", locationId)
		.maybeSingle();

	if (error) {
		throw error;
	}

	return data?.franchise_id ?? null;
}

export async function getSubscribedCustomerIds(params: {
	franchiseId: number;
	channel: MarketingChannel;
	customerIds: number[];
	supabaseClient?: SupabaseClientLike;
}): Promise<Set<number>> {
	const { franchiseId, channel, customerIds, supabaseClient = supabase } = params;

	if (customerIds.length === 0) {
		return new Set();
	}

	const { data, error } = await supabaseClient
		.from("marketing_consent")
		.select("customer_id")
		.eq("franchise_id", franchiseId)
		.eq("channel", channel)
		.eq("status", "subscribed")
		.in("customer_id", customerIds);

	if (error) {
		throw error;
	}

	if (!data) {
		return new Set();
	}

	return new Set(data.map((row) => Number(row.customer_id)));
}

export async function hasActiveMarketingConsent(params: {
	franchiseId: number;
	customerId: number;
	channel: MarketingChannel;
	supabaseClient?: SupabaseClientLike;
}): Promise<boolean> {
	const { franchiseId, customerId, channel, supabaseClient = supabase } = params;

	const { data, error } = await supabaseClient
		.from("marketing_consent")
		.select("status")
		.eq("franchise_id", franchiseId)
		.eq("customer_id", customerId)
		.eq("channel", channel)
		.maybeSingle();

	if (error) {
		throw error;
	}

	return data?.status === "subscribed";
}

export async function upsertMarketingConsent(params: {
	franchiseId: number;
	customerId: number;
	channels: MarketingChannel[];
	status: MarketingConsentStatus;
	consentSource: string;
	metadata?: Record<string, unknown>;
	supabaseClient?: SupabaseClientLike;
}): Promise<void> {
	const {
		franchiseId,
		customerId,
		channels,
		status,
		consentSource,
		metadata = {},
		supabaseClient = supabase,
	} = params;

	if (channels.length === 0) {
		return;
	}

	const now = new Date().toISOString();

	const { data: existingRows, error: existingError } = await supabaseClient
		.from("marketing_consent")
		.select("channel, consented_at")
		.eq("franchise_id", franchiseId)
		.eq("customer_id", customerId)
		.in("channel", channels);

	if (existingError) {
		throw existingError;
	}

	const existingByChannel = new Map<
		string,
		{ consented_at?: string | null }
	>((existingRows ?? []).map((row) => [String(row.channel), row]));

	const rows = channels.map((channel) => ({
		franchise_id: franchiseId,
		customer_id: customerId,
		channel,
		status,
		consent_source: consentSource,
		consented_at:
			status === "subscribed"
				? now
				: existingByChannel.get(channel)?.consented_at ?? null,
		revoked_at: status === "unsubscribed" ? now : null,
		updated_at: now,
		metadata,
	}));

	const { error } = await supabaseClient.from("marketing_consent").upsert(rows, {
		onConflict: "franchise_id,customer_id,channel",
	});

	if (error) {
		throw error;
	}
}

export async function subscribeCustomerFromCheckout(params: {
	franchiseId: number;
	customerId: number;
	supabaseClient?: SupabaseClientLike;
}): Promise<void> {
	const { franchiseId, customerId, supabaseClient = supabase } = params;

	await upsertMarketingConsent({
		franchiseId,
		customerId,
		channels: CHECKOUT_MARKETING_CHANNELS,
		status: "subscribed",
		consentSource: "checkout_checkbox",
		supabaseClient,
	});
}

export async function unsubscribeCustomerFromSms(params: {
	franchiseId: number;
	customerId: number;
	consentSource: string;
	supabaseClient?: SupabaseClientLike;
}): Promise<void> {
	const {
		franchiseId,
		customerId,
		consentSource,
		supabaseClient = supabase,
	} = params;

	await upsertMarketingConsent({
		franchiseId,
		customerId,
		channels: ["sms"],
		status: "unsubscribed",
		consentSource,
		supabaseClient,
	});
}

export async function getFranchiseIdsForTwilioPhoneNumber(params: {
	toPhoneNumber: string;
	supabaseClient?: SupabaseClientLike;
}): Promise<number[]> {
	const { toPhoneNumber, supabaseClient = supabase } = params;

	const normalizedTarget = normalizePhoneNumber(toPhoneNumber);
	if (!normalizedTarget) {
		return [];
	}

	const { data, error } = await supabaseClient
		.from("franchise_info")
		.select("franchise_id, twilio_phone_number")
		.not("twilio_phone_number", "is", null);

	if (error) {
		throw error;
	}

	return (data ?? [])
		.filter((row) => normalizePhoneNumber(String(row.twilio_phone_number)) === normalizedTarget)
		.map((row) => Number(row.franchise_id));
}
