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
	delete process.env.DEV_NOTIFICATION_EMAIL;
});

const subscribers = (count: number): Recipient[] =>
	Array.from({ length: count }, (_, i) => ({
		userId: `u${i}`,
		email: `staff${i}@shop.com`,
		channels: ["email"],
	}));

/** Records when each send *started*, which is what the rate limit actually counts. */
function timingResend() {
	const startedAt: number[] = [];
	const send = vi.fn().mockImplementation(async () => {
		startedAt.push(Date.now());
		return { error: null };
	});
	return { resend: { emails: { send } } as unknown as Resend, send, startedAt };
}

const gaps = (times: number[]) => times.slice(1).map((t, i) => t - times[i]!);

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

	// A function `html` means content differs per recipient (e.g. each holder's own order
	// link) — batching would leak one recipient's link to every other To: address.
	it("sends one message per recipient when html is a function, each with its own content", async () => {
		const send = vi.fn().mockResolvedValue({ error: null });
		const resend = { emails: { send } } as unknown as Resend;

		const result = await sendNotificationEmail({
			recipients,
			subject: "s",
			html: (r) => `<p>hi ${r.email}</p>`,
			resend,
			from: "Test Co <test@emails.zorgo.ai>",
		});

		expect(send).toHaveBeenCalledTimes(2);
		expect(send.mock.calls.map((c) => c[0].to)).toEqual([["a@shop.com"], ["b@shop.com"]]);
		expect(send.mock.calls.map((c) => c[0].html)).toEqual([
			"<p>hi a@shop.com</p>",
			"<p>hi b@shop.com</p>",
		]);
		expect(result).toEqual({ sent: ["a@shop.com", "b@shop.com"], errors: [] });
	});

	it("names which per-recipient send failed without dropping the ones that succeeded", async () => {
		const send = vi
			.fn()
			.mockResolvedValueOnce({ error: null })
			.mockResolvedValueOnce({ error: { message: "bounced" } });
		const resend = { emails: { send } } as unknown as Resend;

		const result = await sendNotificationEmail({
			recipients,
			subject: "s",
			html: (r) => `<p>${r.email}</p>`,
			resend,
			from: "Test Co <test@emails.zorgo.ai>",
		});

		expect(result).toEqual({ sent: ["a@shop.com"], errors: ["bounced"] });
	});
});

describe("sendNotificationEmail rate limiting", () => {
	// Resend answers the 11th request in a second with a 429.
	it("spaces a per-recipient fan-out at no more than ten sends a second", async () => {
		const { resend, send, startedAt } = timingResend();

		const result = await sendNotificationEmail({
			recipients: subscribers(4),
			subject: "s",
			html: (r) => `<p>${r.email}</p>`,
			resend,
			from: "Test Co <test@emails.zorgo.ai>",
		});

		expect(send).toHaveBeenCalledTimes(4);
		expect(result.errors).toEqual([]);
		// A slow box can only widen these, never narrow them.
		for (const gap of gaps(startedAt)) expect(gap).toBeGreaterThanOrEqual(90);
	});

	// The bug this was written for: ten staff sends and the customer's confirmation are
	// separate calls inside one Promise.all, and Resend counts the account, not the call.
	// The customer's mail was last in that array, so it was the one that took the 429.
	it("holds the gate across concurrent calls, so a customer's mail never races a staff fan-out", async () => {
		const { resend, send, startedAt } = timingResend();

		const [staff, customer] = await Promise.all([
			sendNotificationEmail({
				recipients: subscribers(10),
				subject: "staff",
				html: (r) => `<p>${r.email}</p>`,
				resend,
				from: "Test Co <test@emails.zorgo.ai>",
			}),
			sendNotificationEmail({
				recipients: [{ email: "customer@home.com", channels: ["email"] }],
				subject: "customer",
				html: "<p>your order</p>",
				resend,
				from: "Test Co <test@emails.zorgo.ai>",
			}),
		]);

		expect(send).toHaveBeenCalledTimes(11);
		expect(staff.errors).toEqual([]);
		expect(customer).toEqual({ sent: ["customer@home.com"], errors: [] });
		for (const gap of gaps(startedAt)) expect(gap).toBeGreaterThanOrEqual(90);
	});

	it("still sends one message per recipient when there is no dev redirect", async () => {
		const { resend, send } = timingResend();

		await sendNotificationEmail({
			recipients: subscribers(3),
			subject: "s",
			html: (r) => `<p>${r.email}</p>`,
			resend,
			from: "Test Co <test@emails.zorgo.ai>",
		});

		expect(send).toHaveBeenCalledTimes(3);
	});

	// Ten subscribers used to mean ten identical emails in the one dev inbox.
	it("collapses a fan-out to a single send on a box with the dev redirect", async () => {
		process.env.DEV_NOTIFICATION_EMAIL = "dev@example.com";
		const { resend, send } = timingResend();

		const result = await sendNotificationEmail({
			recipients: subscribers(10),
			subject: "s",
			html: (r) => `<p>${r.email}</p>`,
			resend,
			from: "Test Co <test@emails.zorgo.ai>",
		});

		expect(send).toHaveBeenCalledTimes(1);
		expect(result).toEqual({ sent: ["dev@example.com"], errors: [] });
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

	// A function `body` means content differs per recipient (e.g. each holder's own order
	// link) — a shared token/URL would let anyone act as another recipient.
	it("sends each recipient their own body when body is a function", async () => {
		process.env.TWILIO_ACCOUNT_SID = "AC1";
		process.env.TWILIO_MESSAGING_SERVICE_SID = "MG1";
		sendSms.mockResolvedValue({ success: true });

		const result = await sendNotificationSms({ recipients, body: (r) => `hi ${r.userId}` });

		expect(sendSms.mock.calls.map((c) => c[0].body)).toEqual(["hi u1", "hi u3"]);
		expect(result).toEqual({ sent: ["+15550000001", "+15550000003"], errors: [] });
	});
});
