import type { SupabaseClient } from "@supabase/supabase-js";
import {
	userSettingsSchema,
	type SmsConsentStatus,
	type UserSettingsJson,
	type UserSettingsRow,
} from "../schemas/userSettingsSchema";

export async function fetchUserSettings(
	userId: string,
	supabase: SupabaseClient,
): Promise<UserSettingsRow | null> {
	const { data, error } = await supabase
		.from("user_settings")
		.select("*")
		.eq("user_id", userId)
		.maybeSingle();

	if (error) throw error;

	return data;
}

/** Stored diff over schema defaults, so a missing row reads the same as an empty one. */
export function resolveUserSettings(row: UserSettingsRow | null): UserSettingsJson {
	return userSettingsSchema.parse(row?.settings ?? {});
}

/** Merges one level deep, like device settings — `catering_notify` is replaced wholesale. */
export async function updateUserSettings(
	userId: string,
	existingRow: UserSettingsRow | null,
	settings: Partial<UserSettingsJson>,
	supabase: SupabaseClient,
) {
	const current =
		existingRow?.settings && typeof existingRow.settings === "object"
			? existingRow.settings
			: {};

	const payload = { ...current, ...settings };

	const { data, error } = await supabase
		.from("user_settings")
		.upsert({ user_id: userId, settings: payload }, { onConflict: "user_id" })
		.select()
		.single();

	if (error) throw error;

	return data;
}

/**
 * The one writer for the consent columns, so the timestamp rules live in one place —
 * `upsertMarketingConsent` is the same shape for customers.
 *
 * Unsubscribing deliberately leaves `sms_consent_at` untouched: an audit needs to show
 * when consent was given even after it was taken away, and not writing it is what
 * preserves it without a read.
 */
export async function setSmsConsent(params: {
	userId: string;
	status: SmsConsentStatus;
	source: string;
	supabase: SupabaseClient;
}) {
	const { userId, status, source, supabase } = params;
	const now = new Date().toISOString();

	const { error } = await supabase.from("user_settings").upsert(
		{
			user_id: userId,
			sms_consent_status: status,
			sms_consent_source: source,
			...(status === "subscribed"
				? { sms_consent_at: now, sms_consent_revoked_at: null }
				: { sms_consent_revoked_at: now }),
		},
		{ onConflict: "user_id" },
	);

	if (error) throw error;
}
