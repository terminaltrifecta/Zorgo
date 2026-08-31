/**
 * Outbound-notification guard for non-production environments.
 *
 * A dev box runs against the shared DATABASE_URL and the real Resend/Twilio keys, so a
 * single test order is enough to mail (and text) a franchise's actual staff. Setting
 * DEV_NOTIFICATION_EMAIL sends every outbound message to that address instead and drops
 * SMS entirely — there is no equivalent "redirect" for a text that is worth the risk of
 * getting the number wrong.
 *
 * Unset in production, where every function here is the identity.
 */
export const devNotificationEmail = (): string | null =>
	process.env.DEV_NOTIFICATION_EMAIL?.trim() || null;

/** The addresses an email should actually go to, given who it was addressed to. */
export function redirectEmailRecipients(to: string[]): string[] {
	const override = devNotificationEmail();
	if (!override) return to;
	return to.length ? [override] : [];
}

/**
 * A per-recipient fan-out, reduced to the sends worth actually making.
 *
 * `redirectEmailRecipients` collapses the *addresses* but not the sends: a location with
 * ten subscribers still produced ten separate messages, all rewritten to the one dev
 * address. Ten copies of one order in one inbox is noise, and the tail of that fan-out
 * is what pushed the customer's own mail past Resend's rate limit.
 *
 * Identity in production, where each recipient's message really is for a different person.
 */
export function collapseRedirectedRecipients<T>(recipients: T[]): T[] {
	return devNotificationEmail() ? recipients.slice(0, 1) : recipients;
}

/** Whether SMS may be sent at all. False on any box with a dev redirect configured. */
export const smsAllowed = (): boolean => devNotificationEmail() === null;
