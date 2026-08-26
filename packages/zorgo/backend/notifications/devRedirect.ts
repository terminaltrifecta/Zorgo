/**
 * Outbound-notification guard for non-production environments.
 *
 * A dev box runs against the shared DATABASE_URL and the real Resend/Twilio keys, so a
 * single test order is enough to mail (and text) a franchise's actual staff. Setting
 * DEV_NOTIFICATION_EMAIL sends every outbound message to that address instead and drops
 * SMS entirely — there is no equivalent "redirect" for a text that is worth the risk of
 * getting the number wrong.
 *
 * Unset in production, where both functions are the identity.
 */
export const devNotificationEmail = (): string | null =>
	process.env.DEV_NOTIFICATION_EMAIL?.trim() || null;

/** The addresses an email should actually go to, given who it was addressed to. */
export function redirectEmailRecipients(to: string[]): string[] {
	const override = devNotificationEmail();
	if (!override) return to;
	return to.length ? [override] : [];
}

/** Whether SMS may be sent at all. False on any box with a dev redirect configured. */
export const smsAllowed = (): boolean => devNotificationEmail() === null;
