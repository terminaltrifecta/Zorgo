import { beforeEach, describe, expect, it, vi } from "vitest";
import twilio from "twilio";
import { Hono } from "hono";
import optOutRoute from "./twilio-opt-out";

const { setSmsConsent, unsubscribeCustomerFromSms } = vi.hoisted(() => ({
	setSmsConsent: vi.fn().mockResolvedValue(undefined),
	unsubscribeCustomerFromSms: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@zorgo/backend/messaging", () => ({
	cancelQueuedMessages: vi.fn().mockResolvedValue(0),
	getFranchiseIdsForTwilioPhoneNumber: vi.fn().mockResolvedValue([]),
	unsubscribeCustomerFromSms,
}));
vi.mock("@zorgo/universal", () => ({ setSmsConsent }));
vi.mock("../server", () => ({
	log: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
}));
vi.mock("../../lib/clients", () => ({
	supabase: {
		rpc: vi.fn().mockResolvedValue({ data: [{ id: "user-1" }], error: null }),
		from: () => ({
			select: () => ({
				eq: () => ({
					maybeSingle: async () => ({ data: null, error: null }),
					eq: () => ({ data: [], error: null }),
				}),
			}),
		}),
	},
}));

// Mounted the way server.ts mounts it — the mount path is part of the URL Twilio signs.
const app = new Hono().route("/twilio/opt-out", optOutRoute);

const AUTH_TOKEN = "test_auth_token";
const URL_ = "https://api.zorgo.test/twilio/opt-out";
const PARAMS = { From: "+15550001111", Body: "STOP", To: "+15559998888" };

function post(headers: Record<string, string>) {
	return app.request(
		"/twilio/opt-out",
		{
			method: "POST",
			headers: {
				"content-type": "application/x-www-form-urlencoded",
				host: "api.zorgo.test",
				"x-forwarded-proto": "https",
				...headers,
			},
			body: new URLSearchParams(PARAMS).toString(),
		},
		{},
	);
}

describe("POST /twilio/opt-out signature validation", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		process.env.TWILIO_AUTH_TOKEN = AUTH_TOKEN;
	});

	it("accepts a correctly signed request and unsubscribes staff", async () => {
		const res = await post({
			"x-twilio-signature": twilio.getExpectedTwilioSignature(
				AUTH_TOKEN,
				URL_,
				PARAMS,
			),
		});

		expect(res.status).toBe(200);
		expect(setSmsConsent).toHaveBeenCalledWith(
			expect.objectContaining({ userId: "user-1", status: "unsubscribed" }),
		);
	});

	it("rejects a forged STOP with no signature", async () => {
		const res = await post({});
		expect(res.status).toBe(403);
		expect(setSmsConsent).not.toHaveBeenCalled();
	});

	it("rejects a signature computed with the wrong token", async () => {
		const res = await post({
			"x-twilio-signature": twilio.getExpectedTwilioSignature(
				"attacker_token",
				URL_,
				PARAMS,
			),
		});
		expect(res.status).toBe(403);
		expect(setSmsConsent).not.toHaveBeenCalled();
	});

	it("rejects a valid signature replayed against a different URL", async () => {
		const res = await post({
			"x-twilio-signature": twilio.getExpectedTwilioSignature(
				AUTH_TOKEN,
				"https://evil.test/twilio/opt-out",
				PARAMS,
			),
		});
		expect(res.status).toBe(403);
	});

	it("fails closed when TWILIO_AUTH_TOKEN is unset", async () => {
		delete process.env.TWILIO_AUTH_TOKEN;
		const res = await post({
			"x-twilio-signature": twilio.getExpectedTwilioSignature(
				AUTH_TOKEN,
				URL_,
				PARAMS,
			),
		});
		expect(res.status).toBe(403);
		expect(setSmsConsent).not.toHaveBeenCalled();
	});
});
