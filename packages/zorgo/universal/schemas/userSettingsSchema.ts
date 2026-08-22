import { z } from "zod";

// The built-in, capability-gated contact form categories. Franchise-specific custom
// forms (e.g. Zestia's food truck) are not part of this enum — they route through
// plain franchise_feature_config, not a capability + opt-in pair. See ZOR-401.
export const CONTACT_CATEGORIES = ["careers", "questions"] as const;
export type ContactCategory = (typeof CONTACT_CATEGORIES)[number];

/** Sparse JSONB branches only — omit keys at default; never persist `null`. */
export const userSettingsSchema = z.object({
	// location_ids the user wants catering alerts for, per channel. [] = off.
	// A wish, not a grant: the send path intersects these with the user's live
	// permissions row, because a grant can be narrowed after the pref is written.
	catering_notify: z
		.object({
			email: z.array(z.number()).default([]),
			sms: z.array(z.number()).default([]),
		})
		.prefault({}),
	// Same shape as catering_notify, but contact categories are franchise-wide (no
	// location dimension), so the array holds category keys instead of location ids.
	// Eligibility to appear here at all is gated by holding the matching
	// contact.notify_<category> capability — see subscribersForCategory.
	contact_notify: z
		.object({
			email: z.array(z.enum(CONTACT_CATEGORIES)).default([]),
			sms: z.array(z.enum(CONTACT_CATEGORIES)).default([]),
		})
		.prefault({}),
});
export type UserSettingsJson = z.infer<typeof userSettingsSchema>;

export const SMS_CONSENT_STATUSES = ["none", "subscribed", "unsubscribed"] as const;
export type SmsConsentStatus = (typeof SMS_CONSENT_STATUSES)[number];

// Declared here rather than in interfaces.ts, like capabilities.ts's PermissionRow: the
// consent columns are meaningless without the schema above, and interfaces.ts cannot
// import from schemas without closing an import cycle.
//
// No phone column by design — auth.users.phone is written only by the OTP flow, so it is
// the one copy of the number a user cannot forge. A mirror here would be self-writable
// under user_settings_self.
export interface UserSettingsRow {
	user_id: string;
	settings: UserSettingsJson | null;
	sms_consent_status: SmsConsentStatus;
	sms_consent_at: string | null;
	sms_consent_revoked_at: string | null;
	sms_consent_source: string | null;
}
