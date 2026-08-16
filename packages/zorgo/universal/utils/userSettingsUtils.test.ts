import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { resolveUserSettings, setSmsConsent } from "./userSettingsUtils";
import type { UserSettingsRow } from "../schemas/userSettingsSchema";

const row = (r: Partial<UserSettingsRow>): UserSettingsRow => ({
	user_id: "u1",
	settings: null,
	sms_consent_status: "none",
	sms_consent_at: null,
	sms_consent_revoked_at: null,
	sms_consent_source: null,
	...r,
});

/** Captures the payload `setSmsConsent` upserts, so the timestamp rules are assertable. */
function captureUpsert() {
	const calls: Record<string, unknown>[] = [];
	const supabase = {
		from: () => ({
			upsert: async (payload: Record<string, unknown>) => {
				calls.push(payload);
				return { error: null };
			},
		}),
	} as unknown as SupabaseClient;
	return { calls, supabase };
}

describe("resolveUserSettings", () => {
	it("reads a missing row the same as an empty one", () => {
		expect(resolveUserSettings(null)).toEqual(resolveUserSettings(row({ settings: {} as never })));
	});

	it("defaults both channels to off", () => {
		expect(resolveUserSettings(null).catering_notify).toEqual({ email: [], sms: [] });
	});

	it("keeps a stored subscription", () => {
		const stored = row({ settings: { catering_notify: { email: [3], sms: [] } } });
		expect(resolveUserSettings(stored).catering_notify.email).toEqual([3]);
	});
});

describe("setSmsConsent", () => {
	it("stamps consent and clears any prior revocation on subscribe", async () => {
		const { calls, supabase } = captureUpsert();
		await setSmsConsent({ userId: "u1", status: "subscribed", source: "dashboard", supabase });

		expect(calls[0]!.sms_consent_status).toBe("subscribed");
		expect(calls[0]!.sms_consent_at).toEqual(expect.any(String));
		expect(calls[0]!.sms_consent_revoked_at).toBeNull();
	});

	// The audit rule: unsubscribing must not erase when consent was originally given, and
	// not writing the column is what preserves it without re-reading the row.
	it("never writes sms_consent_at on unsubscribe", async () => {
		const { calls, supabase } = captureUpsert();
		await setSmsConsent({ userId: "u1", status: "unsubscribed", source: "twilio_stop", supabase });

		expect(calls[0]).not.toHaveProperty("sms_consent_at");
		expect(calls[0]!.sms_consent_revoked_at).toEqual(expect.any(String));
	});
});
