import type { Resend } from "resend";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Recipient } from "./recipients";

const sendSms = vi.hoisted(() => vi.fn());
vi.mock("../messaging/sms", () => ({ sendSms }));

const { sendNotificationEmail, sendNotificationSms, escapeHtml, emailFrom } = await import("./transports");

describe("emailFrom", () => {
	it("builds a per-franchise display name on the transactional subdomain", () => {
		expect(emailFrom("Zestia")).toBe("Zestia Website <confirmation@emails.zorgo.ai>");
	});

	it("takes a custom local-part for non-default senders", () => {
		expect(emailFrom("Zestia", "forms")).toBe("Zestia Website <forms@emails.zorgo.ai>");
	});
});

describe("escapeHtml", () => {
	it("neutralizes a tenant-name link injection", () => {
		expect(escapeHtml(`</strong><a href="https://evil.com">Accept</a><strong>`)).toBe(
			"&#60;/strong&#62;&#60;a href=&#34;https://evil.com&#34;&#62;Accept&#60;/a&#62;&#60;strong&#62;",
		);
	});

	it("escapes the ampersand so an entity cannot be smuggled through", () => {
		expect(escapeHtml("Ben &amp;lt; Jerry's")).toBe("Ben &#38;amp;lt; Jerry&#39;s");
	});

	it("leaves ordinary names untouched", () => {
		expect(escapeHtml("Amigos Street Tacos — Downtown")).toBe("Amigos Street Tacos — Downtown");
	});
});

const recipients: Recipient[] = [
	{ userId: "u1", email: "a@shop.com", phone: "+15550000001", channels: ["email", "sms"] },
	{ userId: "u2", email: "b@shop.com", channels: ["email"] },
	{ userId: "u3", email: "c@shop.com", phone: "+15550000003", channels: ["sms"] },
];

function fakeResend(error: { message: string } | null = null) {
	const send = vi.fn().mockResolvedValue({ error });
	return { resend: { emails: { send } } as unknown as Resend, send };
}

afterEach(() => {
	sendSms.mockReset();
	delete process.env.TWILIO_ACCOUNT_SID;
	delete process.env.TWILIO_MESSAGING_SERVICE_SID;
});

describe("sendNotificationEmail", () => {
	it("batches only the email-channel recipients into one send", async () => {
		const { resend, send } = fakeResend();
		const result = await sendNotificationEmail({
			recipients,
			subject: "s",
			html: "<p/>",
			resend,
			from: "Test Co <test@emails.zorgo.ai>",
		});

		expect(send).toHaveBeenCalledTimes(1);
		expect(send.mock.calls[0]?.[0]).toMatchObject({ to: ["a@shop.com", "b@shop.com"] });
		expect(result).toEqual({ sent: ["a@shop.com", "b@shop.com"], errors: [] });
	});

	it("does not call Resend when nobody wants email", async () => {
		const { resend, send } = fakeResend();
		const result = await sendNotificationEmail({
			recipients: [{ phone: "+1", channels: ["sms"] }],
			subject: "s",
			html: "<p/>",
			resend,
			from: "Test Co <test@emails.zorgo.ai>",
		});

		expect(send).not.toHaveBeenCalled();
		expect(result).toEqual({ sent: [], errors: [] });
	});

	it("reports a Resend failure instead of throwing", async () => {
		const { resend } = fakeResend({ message: "domain not verified" });
		const result = await sendNotificationEmail({
			recipients,
			subject: "s",
			html: "<p/>",
			resend,
			from: "Test Co <test@emails.zorgo.ai>",
		});

		expect(result).toEqual({ sent: [], errors: ["domain not verified"] });
	});
});

describe("sendNotificationSms", () => {
	it("sends one message per sms-channel phone on the master account", async () => {
		process.env.TWILIO_ACCOUNT_SID = "AC1";
		process.env.TWILIO_MESSAGING_SERVICE_SID = "MG1";
		sendSms.mockResolvedValue({ success: true });

		const result = await sendNotificationSms({ recipients, body: "hi" });

		expect(sendSms).toHaveBeenCalledTimes(2);
		expect(sendSms.mock.calls[0]?.[0]).toEqual({
			accountSid: "AC1",
			messagingServiceSid: "MG1",
			to: "+15550000001",
			body: "hi",
		});
		expect(result).toEqual({ sent: ["+15550000001", "+15550000003"], errors: [] });
	});

	// A2P 10DLC has not cleared, so this is the live state until the Messaging Service exists.
	it("reports unset Twilio env rather than sending", async () => {
		const result = await sendNotificationSms({ recipients, body: "hi" });

		expect(sendSms).not.toHaveBeenCalled();
		expect(result.errors).toEqual(["TWILIO_ACCOUNT_SID or TWILIO_MESSAGING_SERVICE_SID is unset"]);
	});

	it("names the phone that Twilio rejected", async () => {
		process.env.TWILIO_ACCOUNT_SID = "AC1";
		process.env.TWILIO_MESSAGING_SERVICE_SID = "MG1";
		sendSms
			.mockResolvedValueOnce({ success: true })
			.mockResolvedValueOnce({ success: false, error: "unsubscribed recipient" });

		const result = await sendNotificationSms({ recipients, body: "hi" });

		expect(result).toEqual({
			sent: ["+15550000001"],
			errors: ["+15550000003: unsubscribed recipient"],
		});
	});
});
