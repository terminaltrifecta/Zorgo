import type { SupabaseClient } from "@supabase/supabase-js";
import { resolveCapabilities, type UserGrant } from "../../universal/capabilities";
import { getFranchiseFeatureConfig } from "../../universal/franchiseFeatureConfigs";
import { type ContactCategory, type UserSettingsRow } from "../../universal/schemas/userSettingsSchema";
import { resolveUserSettings } from "../../universal/utils/userSettingsUtils";

export type NotificationChannel = "email" | "sms";

export interface Recipient {
	/** Absent for legacy `franchise_feature_config` entries — those are addresses, not accounts. */
	userId?: string;
	email?: string;
	phone?: string;
	channels: NotificationChannel[];
}

/** No/empty `location_ids` is franchise-wide, the same reading `reducePermissions` gives it. */
const coversLocation = (locationId: number) => (grant: UserGrant) =>
	!grant.location_ids?.length || grant.location_ids.includes(locationId);

/**
 * The phone is read from `auth.users`, never a `public` mirror: the OTP flow is its only
 * writer, which is what makes it unforgeable. Unconfirmed is treated as absent.
 */
async function verifiedPhone(
	userId: string,
	supabase: SupabaseClient,
): Promise<string | undefined> {
	const { data } = await supabase.auth.admin.getUserById(userId);
	if (!data?.user?.phone_confirmed_at) return undefined;
	return data.user.phone ?? undefined;
}

/**
 * Who should hear about something happening at `locationId`, and on which channels.
 *
 * A preference is a wish, not a grant: `catering_notify` holds the locations a user asked
 * for, the `permissions` row holds what they may actually see, and this returns the
 * intersection — a grant narrowed after the pref was written must stop the alerts.
 */
export async function subscribersForLocation(
	locationId: number,
	franchiseId: number,
	supabase: SupabaseClient,
): Promise<Recipient[]> {
	const [{ data: grantRows }, cateringConfig] = await Promise.all([
		supabase.rpc("list_grants", { p_franchise_id: franchiseId }),
		getFranchiseFeatureConfig(franchiseId, "catering", supabase),
	]);

	const grants = ((grantRows ?? []) as UserGrant[])
		.filter(coversLocation(locationId))
		.filter((g) => resolveCapabilities(g.role ?? g.portal_role, g.overrides).has("notifications.receive"));

	const { data: settingsRows } = grants.length
		? await supabase
				.from("user_settings")
				.select("*")
				.in(
					"user_id",
					grants.map((g) => g.user_id),
				)
		: { data: [] };

	const settings = new Map(
		((settingsRows ?? []) as UserSettingsRow[]).map((r) => [r.user_id, r]),
	);

	const recipients: Recipient[] = [];

	for (const grant of grants) {
		const row = settings.get(grant.user_id) ?? null;
		const prefs = resolveUserSettings(row).catering_notify;
		const channels: NotificationChannel[] = [];

		if (grant.email && prefs.email.includes(locationId)) channels.push("email");

		const phone =
			prefs.sms.includes(locationId) && row?.sms_consent_status === "subscribed"
				? await verifiedPhone(grant.user_id, supabase)
				: undefined;
		if (phone) channels.push("sms");

		if (channels.length)
			recipients.push({
				userId: grant.user_id,
				email: grant.email ?? undefined,
				phone,
				channels,
			});
	}

	// Legacy franchise config: no user_id, so email-only and consent-less. Merged into a
	// matching subscriber rather than skipped, because a user who turned their own email
	// pref off is still on a list the franchise owns and did not turn off.
	//
	// Still checked against `grants` for a userId even when the address has no subscriber
	// entry above — a grant holder who opted out of `catering_notify.email` (the owner, most
	// often) is real staff and must still bind to their own account, not go out identity-less.
	const legacyEmails = (cateringConfig?.notification_emails ?? [])
		.filter((r) => r.location_id == null || r.location_id === locationId)
		.map((r) => r.email);

	for (const email of legacyEmails) {
		const matchingGrant = grants.find((g) => g.email === email);
		const existing = recipients.find((r) => r.email === email);
		if (!existing) {
			recipients.push({ userId: matchingGrant?.user_id, email, channels: ["email"] });
			continue;
		}
		if (!existing.userId && matchingGrant) existing.userId = matchingGrant.user_id;
		if (!existing.channels.includes("email")) existing.channels.push("email");
	}

	return recipients;
}

/**
 * Who should hear about a contact-form submission in `category`, and on which channels.
 *
 * Franchise-wide, not location-scoped: eligibility is holding `notifications.receive`
 * (granted to owner/manager by default, or to anyone via a per-user override) — the same
 * single gate `subscribersForLocation` checks. Which category/channel someone actually
 * gets is entirely `contact_notify`'s job, not the capability's: a grant without the
 * capability is never eligible regardless of preference, and holding the capability
 * without the opt-in stays silent.
 */
export async function subscribersForCategory(
	category: ContactCategory,
	franchiseId: number,
	supabase: SupabaseClient,
): Promise<Recipient[]> {
	const { data: grantRows } = await supabase.rpc("list_grants", { p_franchise_id: franchiseId });

	const grants = ((grantRows ?? []) as UserGrant[]).filter((g) =>
		resolveCapabilities(g.role ?? g.portal_role, g.overrides).has("notifications.receive"),
	);

	const { data: settingsRows } = grants.length
		? await supabase
				.from("user_settings")
				.select("*")
				.in(
					"user_id",
					grants.map((g) => g.user_id),
				)
		: { data: [] };

	const settings = new Map(
		((settingsRows ?? []) as UserSettingsRow[]).map((r) => [r.user_id, r]),
	);

	const recipients: Recipient[] = [];

	for (const grant of grants) {
		const row = settings.get(grant.user_id) ?? null;
		const prefs = resolveUserSettings(row).contact_notify;
		const channels: NotificationChannel[] = [];

		if (grant.email && prefs.email.includes(category)) channels.push("email");

		const phone =
			prefs.sms.includes(category) && row?.sms_consent_status === "subscribed"
				? await verifiedPhone(grant.user_id, supabase)
				: undefined;
		if (phone) channels.push("sms");

		if (channels.length)
			recipients.push({
				userId: grant.user_id,
				email: grant.email ?? undefined,
				phone,
				channels,
			});
	}

	return recipients;
}
