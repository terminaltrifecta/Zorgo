import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import type { UserGrant } from "../../universal/capabilities";
import type { UserSettingsRow } from "../../universal/schemas/userSettingsSchema";

const catering = vi.hoisted(() => ({
	config: null as { notification_emails?: { email: string; location_id?: number | null }[] } | null,
}));

vi.mock("../../universal/franchiseFeatureConfigs", () => ({
	getFranchiseFeatureConfig: async () => catering.config,
}));

const { subscribersForLocation, subscribersForCategory } = await import("./recipients");

const LOCATION = 2;
const FRANCHISE = 11;

const grant = (g: Partial<UserGrant>): UserGrant =>
	({
		user_id: "u1",
		email: "manager@shop.com",
		name: null,
		avatar_url: null,
		role: "manager",
		portal_role: null,
		location_ids: null,
		overrides: null,
		invited_at: null,
		email_confirmed_at: null,
		...g,
	}) as UserGrant;

const prefs = (r: Partial<UserSettingsRow> & { email?: number[]; sms?: number[] }): UserSettingsRow => ({
	user_id: r.user_id ?? "u1",
	settings: { catering_notify: { email: r.email ?? [], sms: r.sms ?? [] } },
	sms_consent_status: r.sms_consent_status ?? "none",
	sms_consent_at: null,
	sms_consent_revoked_at: null,
	sms_consent_source: null,
});

function fakeSupabase(opts: {
	grants?: UserGrant[];
	settings?: UserSettingsRow[];
	phones?: Record<string, { phone: string | null; confirmed?: boolean }>;
}) {
	return {
		rpc: async () => ({ data: opts.grants ?? [] }),
		from: () => ({
			select: () => ({ in: async () => ({ data: opts.settings ?? [] }) }),
		}),
		auth: {
			admin: {
				getUserById: async (userId: string) => {
					const entry = opts.phones?.[userId];
					return {
						data: {
							user: entry
								? {
										phone: entry.phone,
										phone_confirmed_at: entry.confirmed === false ? null : "2026-08-01T00:00:00Z",
									}
								: null,
						},
					};
				},
			},
		},
	} as unknown as SupabaseClient;
}

const subscribers = (supabase: SupabaseClient) =>
	subscribersForLocation(LOCATION, FRANCHISE, supabase);

describe("subscribersForLocation", () => {
	// The whole point of the function: the pref is a wish, the permissions row is the grant.
	it("narrows a pref to the locations the grant actually covers", async () => {
		catering.config = null;
		const result = await subscribers(
			fakeSupabase({
				grants: [grant({ location_ids: [LOCATION] })],
				settings: [prefs({ email: [1, LOCATION] })],
			}),
		);

		expect(result).toEqual([
			{ userId: "u1", email: "manager@shop.com", phone: undefined, channels: ["email"] },
		]);
	});

	it("drops a pref for a location the grant does not cover", async () => {
		catering.config = null;
		const result = await subscribers(
			fakeSupabase({
				grants: [grant({ location_ids: [99] })],
				settings: [prefs({ email: [LOCATION] })],
			}),
		);

		expect(result).toEqual([]);
	});

	it("excludes staff without notifications.receive even when opted in", async () => {
		catering.config = null;
		const result = await subscribers(
			fakeSupabase({
				grants: [grant({ role: "staff", location_ids: [LOCATION] })],
				settings: [prefs({ email: [LOCATION] })],
			}),
		);

		expect(result).toEqual([]);
	});

	it("treats an empty location_ids as franchise-wide", async () => {
		catering.config = null;
		const result = await subscribers(
			fakeSupabase({
				grants: [grant({ location_ids: [] })],
				settings: [prefs({ email: [LOCATION] })],
			}),
		);

		expect(result[0]?.channels).toEqual(["email"]);
	});

	it.each(["none", "unsubscribed"] as const)(
		"drops sms but keeps email when consent is %s",
		async (status) => {
			catering.config = null;
			const result = await subscribers(
				fakeSupabase({
					grants: [grant({})],
					settings: [prefs({ email: [LOCATION], sms: [LOCATION], sms_consent_status: status })],
					phones: { u1: { phone: "+15551234567" } },
				}),
			);

			expect(result[0]?.channels).toEqual(["email"]);
			expect(result[0]?.phone).toBeUndefined();
		},
	);

	it("sends sms when consent and a verified phone are both present", async () => {
		catering.config = null;
		const result = await subscribers(
			fakeSupabase({
				grants: [grant({})],
				settings: [prefs({ sms: [LOCATION], sms_consent_status: "subscribed" })],
				phones: { u1: { phone: "+15551234567" } },
			}),
		);

		expect(result[0]?.channels).toEqual(["sms"]);
		expect(result[0]?.phone).toBe("+15551234567");
	});

	it("yields no sms channel when consent exists but the account has no phone", async () => {
		catering.config = null;
		const result = await subscribers(
			fakeSupabase({
				grants: [grant({})],
				settings: [prefs({ sms: [LOCATION], sms_consent_status: "subscribed" })],
			}),
		);

		expect(result).toEqual([]);
	});

	// Unconfirmed means unverified means forgeable — the no-phone-column design rests on it.
	it("ignores an unconfirmed phone", async () => {
		catering.config = null;
		const result = await subscribers(
			fakeSupabase({
				grants: [grant({})],
				settings: [prefs({ sms: [LOCATION], sms_consent_status: "subscribed" })],
				phones: { u1: { phone: "+15551234567", confirmed: false } },
			}),
		);

		expect(result).toEqual([]);
	});

	it("keeps a legacy config email as consent-less email-only", async () => {
		catering.config = { notification_emails: [{ email: "owner@shop.com", location_id: null }] };
		const result = await subscribers(fakeSupabase({}));

		expect(result).toEqual([{ email: "owner@shop.com", channels: ["email"] }]);
	});

	it("matches a null legacy location_id to every location and excludes a mismatch", async () => {
		catering.config = {
			notification_emails: [
				{ email: "all@shop.com", location_id: null },
				{ email: "here@shop.com", location_id: LOCATION },
				{ email: "elsewhere@shop.com", location_id: 99 },
			],
		};
		const result = await subscribers(fakeSupabase({}));

		expect(result.map((r) => r.email)).toEqual(["all@shop.com", "here@shop.com"]);
	});

	it("dedupes a legacy email that matches a subscriber's address", async () => {
		catering.config = { notification_emails: [{ email: "manager@shop.com", location_id: null }] };
		const result = await subscribers(
			fakeSupabase({
				grants: [grant({})],
				settings: [prefs({ email: [LOCATION] })],
			}),
		);

		expect(result).toHaveLength(1);
		expect(result[0]).toMatchObject({ userId: "u1", channels: ["email"] });
	});

	// The owner's real case: they hold a grant but opted `catering_notify.email` off, so
	// the pref loop never adds them — they only appear via the legacy address, and only this
	// backfill gives an order-access token something to bind to instead of going out blind.
	it("binds a legacy-only address to its account's userId when a grant matches", async () => {
		catering.config = { notification_emails: [{ email: "owner@shop.com", location_id: null }] };
		const result = await subscribers(
			fakeSupabase({
				grants: [grant({ user_id: "u-owner", email: "owner@shop.com", role: "owner" })],
				settings: [], // no catering_notify row — opted out, same as the real owner case
			}),
		);

		expect(result).toEqual([{ userId: "u-owner", email: "owner@shop.com", channels: ["email"] }]);
	});

	it("leaves a legacy address with no matching grant userId-less", async () => {
		catering.config = { notification_emails: [{ email: "steve@shop.com", location_id: null }] };
		const result = await subscribers(fakeSupabase({}));

		expect(result).toEqual([{ email: "steve@shop.com", channels: ["email"] }]);
	});

	// The franchise's own list is not the user's to switch off, so it re-adds the channel.
	it("restores the email channel for a subscriber who opted out but is in the legacy list", async () => {
		catering.config = { notification_emails: [{ email: "manager@shop.com", location_id: null }] };
		const result = await subscribers(
			fakeSupabase({
				grants: [grant({})],
				settings: [prefs({ sms: [LOCATION], sms_consent_status: "subscribed" })],
				phones: { u1: { phone: "+15551234567" } },
			}),
		);

		expect(result).toHaveLength(1);
		expect(result[0]?.channels).toEqual(["sms", "email"]);
	});
});

const contactPrefs = (
	r: Partial<UserSettingsRow> & { email?: ("careers" | "questions")[]; sms?: ("careers" | "questions")[] },
): UserSettingsRow => ({
	user_id: r.user_id ?? "u1",
	settings: { contact_notify: { email: r.email ?? [], sms: r.sms ?? [] } },
	sms_consent_status: r.sms_consent_status ?? "none",
	sms_consent_at: null,
	sms_consent_revoked_at: null,
	sms_consent_source: null,
});

describe("subscribersForCategory", () => {
	// Eligibility is the capability, not the location or the category — role defaults
	// (owner/manager) grant notifications.receive for free; category/channel selection
	// lives entirely in contact_notify.
	it("includes a manager by default once they've opted in", async () => {
		const result = await subscribersForCategory(
			"careers",
			FRANCHISE,
			fakeSupabase({
				grants: [grant({ role: "manager" })],
				settings: [contactPrefs({ email: ["careers"] })],
			}),
		);

		expect(result).toEqual([
			{ userId: "u1", email: "manager@shop.com", phone: undefined, channels: ["email"] },
		]);
	});

	it("excludes staff without the capability even when opted in", async () => {
		const result = await subscribersForCategory(
			"careers",
			FRANCHISE,
			fakeSupabase({
				grants: [grant({ role: "staff" })],
				settings: [contactPrefs({ email: ["careers"] })],
			}),
		);

		expect(result).toEqual([]);
	});

	it("includes staff granted the capability through a per-user override", async () => {
		const result = await subscribersForCategory(
			"careers",
			FRANCHISE,
			fakeSupabase({
				grants: [grant({ role: "staff", overrides: { grant: ["notifications.receive"] } })],
				settings: [contactPrefs({ email: ["careers"] })],
			}),
		);

		expect(result).toEqual([
			{ userId: "u1", email: "manager@shop.com", phone: undefined, channels: ["email"] },
		]);
	});

	it("keeps categories independent — opting into questions doesn't leak into careers", async () => {
		const result = await subscribersForCategory(
			"careers",
			FRANCHISE,
			fakeSupabase({
				grants: [grant({ role: "manager" })],
				settings: [contactPrefs({ email: ["questions"] })],
			}),
		);

		expect(result).toEqual([]);
	});

	it("drops a capability holder with no opt-in preference at all", async () => {
		const result = await subscribersForCategory(
			"careers",
			FRANCHISE,
			fakeSupabase({ grants: [grant({ role: "manager" })], settings: [] }),
		);

		expect(result).toEqual([]);
	});

	it("returns empty when nobody at the franchise holds the capability", async () => {
		const result = await subscribersForCategory("careers", FRANCHISE, fakeSupabase({ grants: [] }));
		expect(result).toEqual([]);
	});

	it("sends sms when opted in with verified consent", async () => {
		const result = await subscribersForCategory(
			"questions",
			FRANCHISE,
			fakeSupabase({
				grants: [grant({ role: "manager" })],
				settings: [contactPrefs({ sms: ["questions"], sms_consent_status: "subscribed" })],
				phones: { u1: { phone: "+15551234567" } },
			}),
		);

		expect(result[0]?.channels).toEqual(["sms"]);
	});
});
