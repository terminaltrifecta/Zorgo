import { render } from "@react-email/render";
import {
	CUSTOMER_CATERING_CONFIRMED_EMAIL_NAME,
	CUSTOMER_CATERING_REQUEST_EMAIL_NAME,
	CustomerCateringConfirmedEmail,
	CustomerCateringRequestEmail,
	FRANCHISE_CATERING_REQUEST_EMAIL_NAME,
	FranchiseCateringRequestEmail,
	OPT_OUT_FOOTER,
	ORDER_CONFIRMATION_EMAIL_NAME,
	OrderConfirmationEmail,
	STAFF_CATERING_CONFIRMED_EMAIL_NAME,
	StaffCateringConfirmedEmail,
	customerDisplayName,
	emailFrom,
	emailSubject,
	fetchFranchiseBranding,
	generateCateringOrderPdf,
	sendNotificationEmail,
	sendNotificationSms,
	subscribersForLocation,
	type NotificationResult,
	type Recipient,
} from "@zorgo/backend";
import { fetchOrder } from "@zorgo/backend/orders/fetch";
import { ORDER_ACCESS_TOKEN_PURPOSE } from "@zorgo/backend/orders/access";
import { generateToken } from "@zorgo/backend/tokenUtils";
import {
	order as orderEvents,
	buildOrderUrl,
	getOrderComponentBreakdown,
	orderRef,
	CHARGE_STATUSES,
	type Order,
} from "@zorgo/universal";
import { event, redis, resend } from "../../../lib/clients";
import type {
	SkillTriggerConfig,
	SkillTriggerContext,
	SkillTriggerOutput,
} from "../../engine/types";

const THIRTY_DAYS_SECONDS = 30 * 24 * 60 * 60;

export const triggerConfig: SkillTriggerConfig = {
	events: [
		orderEvents.catering.requested.name,
		orderEvents.catering.confirmed.name,
		orderEvents.completed.name,
	],
};

/** `staffRecipients: undefined` means the flow has no staff half, so zero is not an alert. */
interface Outcome extends NotificationResult {
	staffRecipients?: number;
}

const EMPTY: NotificationResult = { sent: [], errors: [] };

const merge = (results: NotificationResult[]): NotificationResult => ({
	sent: results.flatMap((r) => r.sent),
	errors: results.flatMap((r) => r.errors),
});

/** A `userId`-less token resolves to zero capabilities — the right shape for a customer,
 *  or a staff address with no matching account. */
async function mintOrderUrl(orderId: number, userId?: string): Promise<string> {
	const token = await generateToken(
		redis,
		ORDER_ACCESS_TOKEN_PURPOSE,
		{ orderId, ...(userId && { userId }) },
		THIRTY_DAYS_SECONDS,
	);
	return buildOrderUrl(process.env.ZORGO_SITE_URL ?? "", orderId, token);
}

/** One token per recipient — the link makes its holder act as themselves, so a shared
 *  token/URL would let anyone use another recipient's identity. Only recipients who'll
 *  actually receive a channel-appropriate send get one minted. */
async function mintOrderUrlsByRecipient(
	recipients: Recipient[],
	orderId: number,
): Promise<Map<Recipient, string>> {
	return new Map(
		await Promise.all(
			recipients
				.filter((r) => (r.channels.includes("email") && r.email) || (r.channels.includes("sms") && r.phone))
				.map(async (r) => [r, await mintOrderUrl(orderId, r.userId)] as const),
		),
	);
}

export async function onTrigger(
	context: SkillTriggerContext,
): Promise<SkillTriggerOutput[]> {
	if (context.invokedBy.type !== "event") return [];

	const { eventName, eventPayload } = context.invokedBy;
	const orderId = Number(eventPayload.orderId);
	if (!orderId) {
		console.error(`[ORDER_NOTIFICATIONS] "${eventName}" carried no orderId`);
		return [];
	}

	const order = await fetchOrder(orderId);
	if (!order) {
		return [result(orderId, eventName, { ...EMPTY, errors: [`Order ${orderId} not found`] })];
	}

	// Replaying a lost fan-out re-runs the whole flow, but the customer's mail may already
	// have gone out — re-sending it is worse than the staff gap it is fixing. Set by
	// scripts/replay-notifications.ts --staff-only; absent on every real event.
	const staffOnly = eventPayload.staffOnly === true;

	switch (eventName) {
		case orderEvents.catering.requested.name:
			return [result(orderId, eventName, await cateringRequested(context, order, staffOnly))];
		case orderEvents.catering.confirmed.name:
			return [result(orderId, eventName, await cateringConfirmed(context, order, staffOnly))];
		case orderEvents.completed.name:
			// Catering has its own confirmed-email flow; this is the walk-up/online receipt.
			if (order.is_catering) return [];
			// The receipt is the whole flow here, so staff-only leaves nothing to send.
			if (staffOnly) return [];
			return [result(orderId, eventName, await orderCompleted(context, order))];
		default:
			return [];
	}
}

function result(orderId: number, eventName: string, outcome: Outcome): SkillTriggerOutput {
	return {
		severity: outcome.errors.length
			? "critical"
			: outcome.staffRecipients === 0
				? "warning"
				: "info",
		skillData: {
			orderId,
			eventName,
			sent: outcome.sent,
			errors: outcome.errors,
			...(outcome.staffRecipients !== undefined && {
				staffRecipients: outcome.staffRecipients,
			}),
		},
	};
}

async function cateringRequested(
	context: SkillTriggerContext,
	order: Order,
	staffOnly: boolean,
): Promise<Outcome> {
	const { supabase, franchiseId } = context;

	const [{ franchise, franchiseName, branding }, recipients] = await Promise.all([
		fetchFranchiseBranding(franchiseId, supabase),
		subscribersForLocation(order.location_id, franchiseId, supabase),
	]);

	if (!franchise) {
		return { ...EMPTY, errors: [`Franchise ${franchiseId} not found`] };
	}

	const code = orderRef(order);

	const orderUrlByRecipient = await mintOrderUrlsByRecipient(recipients, order.order_id);

	const staffHtmlByEmail = new Map(
		await Promise.all(
			recipients
				.filter((r) => r.channels.includes("email") && r.email)
				.map(async (r) => {
					const html = await render(
						FranchiseCateringRequestEmail({
							franchiseName,
							primaryColor: branding.primary,
							confirmUrl: orderUrlByRecipient.get(r)!,
							order,
						}),
					);
					return [r.email!, html] as const;
				}),
		),
	);

	const [pdf, customerOrderUrl] = await Promise.all([
		generateCateringOrderPdf(order, franchise, getOrderComponentBreakdown(order)),
		order.customer.email && !staffOnly ? mintOrderUrl(order.order_id) : null,
	]);

	const customerHtml = customerOrderUrl
		? await render(
				CustomerCateringRequestEmail({
					franchiseName,
					primaryColor: branding.primary,
					orderUrl: customerOrderUrl,
					order,
				}),
			)
		: null;

	const sends = await Promise.all([
		sendNotificationEmail({
			recipients,
			subject: emailSubject({
				audience: "staff",
				name: FRANCHISE_CATERING_REQUEST_EMAIL_NAME,
				customerName: customerDisplayName(order.customer),
				location: order.location_name,
			}),
			html: (r) => staffHtmlByEmail.get(r.email!) ?? "",
			attachments: [{ filename: `catering-brief-${order.order_id}.pdf`, content: pdf }],
			resend,
			from: emailFrom(franchiseName),
		}),
		sendNotificationSms({
			recipients,
			body: (r) =>
				`New ${franchiseName} catering request #${code} at ${order.location_name ?? `location ${order.location_id}`}. Review it: ${orderUrlByRecipient.get(r)!}${OPT_OUT_FOOTER}`,
		}),
		customerHtml
			? sendNotificationEmail({
					recipients: [{ email: order.customer.email!, channels: ["email"] }],
					subject: emailSubject({ audience: "customer", name: CUSTOMER_CATERING_REQUEST_EMAIL_NAME }),
					html: customerHtml,
					resend,
					from: emailFrom(franchiseName),
				})
			: EMPTY,
	]);

	return { ...merge(sends), staffRecipients: recipients.length };
}

async function cateringConfirmed(
	context: SkillTriggerContext,
	order: Order,
	staffOnly: boolean,
): Promise<Outcome> {
	const { supabase, franchiseId } = context;

	const [{ franchiseName, branding }, recipients] = await Promise.all([
		fetchFranchiseBranding(franchiseId, supabase),
		subscribersForLocation(order.location_id, franchiseId, supabase),
	]);

	const code = orderRef(order);
	const where = order.location_name ?? `location ${order.location_id}`;

	const [staffHtmlByEmail, customerHtml] = await Promise.all([
		Promise.all(
			recipients
				.filter((r) => r.channels.includes("email") && r.email)
				.map(async (r) => {
					const orderUrl = await mintOrderUrl(order.order_id, r.userId);
					const html = await render(
						StaffCateringConfirmedEmail({ franchiseName, primaryColor: branding.primary, orderUrl, order }),
					);
					return [r.email!, html] as const;
				}),
		).then((entries) => new Map(entries)),
		order.customer.email && !staffOnly
			? mintOrderUrl(order.order_id).then((orderUrl) =>
					render(
						CustomerCateringConfirmedEmail({ franchiseName, primaryColor: branding.primary, orderUrl, order }),
					),
				)
			: null,
	]);

	const sends = await Promise.all([
		sendNotificationEmail({
			recipients,
			subject: emailSubject({
				audience: "staff",
				name: STAFF_CATERING_CONFIRMED_EMAIL_NAME,
				customerName: customerDisplayName(order.customer),
				location: order.location_name,
			}),
			html: (r) => staffHtmlByEmail.get(r.email!) ?? "",
			resend,
			from: emailFrom(franchiseName),
		}),
		sendNotificationSms({
			recipients,
			body: `${franchiseName} catering order #${code} at ${where} is confirmed.${OPT_OUT_FOOTER}`,
		}),
		customerHtml
			? sendNotificationEmail({
					recipients: [{ email: order.customer.email!, channels: ["email"] }],
					subject: emailSubject({ audience: "customer", name: CUSTOMER_CATERING_CONFIRMED_EMAIL_NAME }),
					html: customerHtml,
					resend,
					from: emailFrom(franchiseName),
				})
			: EMPTY,
	]);

	if (customerHtml && !sends[2].errors.length) {
		event.info(orderEvents.confirmation_email_sent, {
			orderId: order.order_id,
			recipient: order.customer.email!,
		});
	}

	return { ...merge(sends), staffRecipients: recipients.length };
}

async function orderCompleted(
	context: SkillTriggerContext,
	order: Order,
): Promise<Outcome> {
	const { supabase, franchiseId } = context;

	if (!order.customer?.email) return EMPTY;

	const charge =
		order.charges.find((c) => c.charge_status === CHARGE_STATUSES.SUCCESS) ?? order.charges[0];
	if (!charge) {
		return { ...EMPTY, errors: [`Order ${order.order_id} has no charge to receipt`] };
	}

	const [{ franchiseName, branding }, { data: location }] = await Promise.all([
		fetchFranchiseBranding(franchiseId, supabase),
		supabase
			.from("locations")
			.select("address")
			.eq("location_id", order.location_id)
			.maybeSingle(),
	]);

	const restaurant = {
		name: franchiseName,
		locationName: order.location_name || `Location ${order.location_id}`,
		address: location?.address as string | undefined,
	};

	const code = orderRef(order);
	const orderUrl = await mintOrderUrl(order.order_id);
	const html = await render(
		OrderConfirmationEmail({
			order,
			restaurant,
			franchiseName,
			primaryColor: branding.primary,
			subtotal: charge.subtotal,
			tax: charge.tax,
			tip: charge.tip,
			total: charge.total,
			discount: charge.discount,
			orderNumber: code,
			orderUrl,
		}),
	);

	const sent = await sendNotificationEmail({
		recipients: [{ email: order.customer.email, channels: ["email"] }],
		subject: emailSubject({ audience: "customer", name: ORDER_CONFIRMATION_EMAIL_NAME }),
		html,
		resend,
		from: emailFrom(franchiseName),
	});

	if (!sent.errors.length) {
		event.info(orderEvents.confirmation_email_sent, {
			orderId: order.order_id,
			recipient: order.customer.email,
		});
	}

	return sent;
}
