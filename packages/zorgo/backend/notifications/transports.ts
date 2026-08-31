import type { Resend } from "resend";
import { sendSms } from "../messaging/sms";
import { collapseRedirectedRecipients, redirectEmailRecipients, smsAllowed } from "./devRedirect";
import type { Recipient } from "./recipients";

/**
 * Resend rejects the 11th request in any second with a 429, and the account is the unit —
 * not the call. A catering order fans out to every subscriber at a location *and* mails
 * the customer, as separate `sendNotificationEmail` calls racing inside one `Promise.all`,
 * so a per-call limiter would not have seen the collision that dropped the customer's
 * confirmation at a ten-subscriber location.
 *
 * One module-level gate spaces every send in this file instead. Sends still overlap — only
 * their *starts* are queued — so a ten-recipient fan-out costs a second, not ten.
 */
const SENDS_PER_SECOND = 10;
const SEND_INTERVAL_MS = 1000 / SENDS_PER_SECOND;

let sendGate: Promise<unknown> = Promise.resolve();

function rateLimited<T>(send: () => Promise<T>): Promise<T> {
	const slot = sendGate;
	sendGate = slot.then(() => new Promise((resolve) => setTimeout(resolve, SEND_INTERVAL_MS)));
	return slot.then(send);
}

/**
 * Franchise-facing transactional mail (order/catering confirmations, contact forms) sends
 * from this subdomain, kept separate from zorgotech.com's Zorgo-branded product mail
 * (invites, etc) so the two never share sender reputation.
 */
export const emailFrom = (franchiseName: string, address = "confirmation"): string =>
	`${franchiseName} Website <${address}@emails.zorgo.ai>`;

/**
 * For interpolating tenant-controlled text (franchise/location names) into a hand-rolled
 * html string. react-email templates escape their own props — this is for the ones that
 * are still template literals.
 */
export const escapeHtml = (s: string): string =>
	s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** `sent` is the destinations delivered to; `errors` is what the caller raises an alert on. */
export interface NotificationResult {
	sent: string[];
	errors: string[];
}

export async function sendNotificationEmail(params: {
	recipients: Recipient[];
	subject: string;
	/** A function is per-recipient content (e.g. each holder's own order link) — one send
	 *  per address, run through the dev redirect individually. A plain string stays one
	 *  batched send. */
	html: string | ((recipient: Recipient) => string);
	resend: Resend;
	attachments?: { filename: string; content: Buffer }[];
	from: string;
}): Promise<NotificationResult> {
	const emailRecipients = params.recipients.filter((r) => r.channels.includes("email") && r.email);
	if (!emailRecipients.length) return { sent: [], errors: [] };

	if (typeof params.html === "function") {
		const htmlFor = params.html;
		const results = await Promise.all(
			collapseRedirectedRecipients(emailRecipients).map(async (r) => {
				const [to] = redirectEmailRecipients([r.email!]);
				if (!to) return null;
				const { error } = await rateLimited(() =>
					params.resend.emails.send({
						from: params.from,
						to: [to],
						subject: params.subject,
						html: htmlFor(r),
						...(params.attachments && { attachments: params.attachments }),
					}),
				);
				return { to, error };
			}),
		);
		const settled = results.filter((r): r is NonNullable<(typeof results)[number]> => r !== null);
		return {
			sent: settled.filter((r) => !r.error).map((r) => r.to),
			errors: settled.filter((r) => r.error).map((r) => r.error!.message),
		};
	}

	// ponytail: one batched send, so every recipient sees the others' addresses — same as
	// today, and they share a franchise. Per-recipient content (above) when that's not true.
	const to = redirectEmailRecipients(emailRecipients.map((r) => r.email!));
	if (!to.length) return { sent: [], errors: [] };

	const { error } = await rateLimited(() =>
		params.resend.emails.send({
			from: params.from,
			to,
			subject: params.subject,
			html: params.html,
			...(params.attachments && { attachments: params.attachments }),
		}),
	);

	return error ? { sent: [], errors: [error.message] } : { sent: to, errors: [] };
}

/**
 * Staff SMS goes out on the master Zorgo account through the A2P-registered Messaging
 * Service, never a franchise subaccount — one consent record, one sender.
 */
export async function sendNotificationSms(params: {
	recipients: Recipient[];
	/** A function is per-recipient content (e.g. each holder's own order link) — same
	 *  rationale as `sendNotificationEmail`'s `html`. */
	body: string | ((recipient: Recipient) => string);
}): Promise<NotificationResult> {
	if (!smsAllowed()) return { sent: [], errors: [] };

	const smsRecipients = params.recipients.filter((r) => r.channels.includes("sms") && r.phone);
	if (!smsRecipients.length) return { sent: [], errors: [] };

	const accountSid = process.env.TWILIO_ACCOUNT_SID;
	const messagingServiceSid = process.env.TWILIO_MESSAGING_SERVICE_SID;
	if (!accountSid || !messagingServiceSid)
		return {
			sent: [],
			errors: ["TWILIO_ACCOUNT_SID or TWILIO_MESSAGING_SERVICE_SID is unset"],
		};

	const bodyFor = typeof params.body === "function" ? params.body : () => params.body as string;

	const results = await Promise.all(
		smsRecipients.map(async (r) => ({
			phone: r.phone!,
			...(await sendSms({
				accountSid,
				messagingServiceSid,
				to: r.phone!,
				body: bodyFor(r),
			})),
		})),
	);

	return {
		sent: results.filter((r) => r.success).map((r) => r.phone),
		errors: results.filter((r) => !r.success).map((r) => `${r.phone}: ${r.error}`),
	};
}
