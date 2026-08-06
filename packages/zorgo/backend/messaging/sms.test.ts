import { describe, expect, it, vi } from "vitest";

const create = vi.fn().mockResolvedValue({ sid: "SM1", status: "queued" });
const twilioFactory = vi.fn(() => ({ messages: { create } }));

vi.mock("twilio", () => ({ default: twilioFactory }));

const single = vi.fn();
vi.mock("../supabase", () => ({
	createBackendSupabase: () => ({
		from: () => ({ select: () => ({ eq: () => ({ single }) }) }),
	}),
}));

process.env.TWILIO_API_KEY_SID = "SK_test";
process.env.TWILIO_API_KEY_SECRET = "secret";

const { sendSms, sendFranchiseSms, validateMessageCost } = await import(
	"./sms"
);

describe("sendSms", () => {
	it("sends via Messaging Service when given one, never as a From number", async () => {
		create.mockClear();
		twilioFactory.mockClear();

		const result = await sendSms({
			accountSid: "AC_master",
			messagingServiceSid: "MG_zorgo",
			to: "+15550001111",
			body: "New catering order at Main St.",
		});

		expect(result.success).toBe(true);
		expect(twilioFactory).toHaveBeenCalledWith("SK_test", "secret", {
			accountSid: "AC_master",
		});
		expect(create.mock.calls[0][0]).toMatchObject({
			messagingServiceSid: "MG_zorgo",
			to: "+15550001111",
		});
		expect(create.mock.calls[0][0]).not.toHaveProperty("from");
	});

	it("falls back to a From number when no Messaging Service is given", async () => {
		create.mockClear();

		await sendSms({
			accountSid: "AC_sub",
			from: "+15559998888",
			to: "+15550001111",
			body: "hi",
		});

		expect(create.mock.calls[0][0]).toMatchObject({ from: "+15559998888" });
		expect(create.mock.calls[0][0]).not.toHaveProperty("messagingServiceSid");
	});

	it("routes a franchise blast through its subaccount and number, unchanged", async () => {
		create.mockClear();
		twilioFactory.mockClear();
		single.mockResolvedValue({
			data: { twilio_sid: "AC_franchise_sub", twilio_phone_number: "+15551234567" },
			error: null,
		});

		const result = await sendFranchiseSms({
			franchiseId: 1,
			to: "+15550001111",
			body: "Your order is ready!",
		});

		expect(result.success).toBe(true);
		expect(twilioFactory).toHaveBeenCalledWith("SK_test", "secret", {
			accountSid: "AC_franchise_sub",
		});
		expect(create.mock.calls[0][0]).toEqual({
			body: "Your order is ready!",
			to: "+15550001111",
			from: "+15551234567",
		});
		expect(create.mock.calls[0][0]).not.toHaveProperty("messagingServiceSid");
	});

	it("fails a blast when the franchise has no Twilio config", async () => {
		create.mockClear();
		single.mockResolvedValue({ data: null, error: null });

		const result = await sendFranchiseSms({
			franchiseId: 99,
			to: "+15550001111",
			body: "hi",
		});

		expect(result.success).toBe(false);
		expect(result.error).toContain("No Twilio config found");
		expect(create).not.toHaveBeenCalled();
	});

	it("blocks a multi-segment message unless forced", async () => {
		create.mockClear();
		const body = "a".repeat(161);
		expect(validateMessageCost(body).safe).toBe(false);

		const blocked = await sendSms({
			accountSid: "AC_master",
			messagingServiceSid: "MG_zorgo",
			to: "+15550001111",
			body,
		});

		expect(blocked.success).toBe(false);
		expect(blocked.error).toContain("COST_SAFETY");
		expect(create).not.toHaveBeenCalled();

		const forced = await sendSms({
			accountSid: "AC_master",
			messagingServiceSid: "MG_zorgo",
			to: "+15550001111",
			body,
			force: true,
		});

		expect(forced.success).toBe(true);
		expect(create).toHaveBeenCalledOnce();
	});
});
