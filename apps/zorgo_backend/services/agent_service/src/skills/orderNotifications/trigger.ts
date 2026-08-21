import { render } from "@react-email/render";
import {
	CustomerCateringConfirmedEmail,
	CustomerCateringRequestEmail,
	FranchiseCateringRequestEmail,
	OPT_OUT_FOOTER,
	OrderConfirmationEmail,
	escapeHtml,
	fetchFranchiseBranding,
	generateCateringOrderPdf,
	sendNotificationEmail,
	sendNotificationSms,
	subscribersForLocation,
	type NotificationResult,
} from "@zorgo/backend";
import { fetchOrder } from "@zorgo/backend/orders/fetch";
import { generateToken } from "@zorgo/backend/tokenUtils";
import {
	order as orderEvents,
	buildCateringConfirmUrl,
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

	const token = await generateToken(
		redis,
		"catering_confirm",
		{ orderId: order.order_id },
		THIRTY_DAYS_SECONDS,
	);
	const confirmUrl = buildCateringConfirmUrl(process.env.ZORGO_SITE_URL ?? "", token);
	const code = orderRef(order);

	const [staffHtml, pdf, customerHtml] = await Promise.all([
		render(FranchiseCateringRequestEmail({ franchiseName, primaryColor: branding.primary, confirmUrl, order })),
		generateCateringOrderPdf(order, franchise, getOrderComponentBreakdown(order)),
		order.customer.email && !staffOnly
			? render(CustomerCateringRequestEmail({ franchiseName, primaryColor: branding.primary, order }))
			: null,
	]);

	const sends = await Promise.all([
		sendNotificationEmail({
			recipients,
			subject: `[${order.location_name}] — New ${franchiseName} Catering Request — #${code}`,
			html: staffHtml,
			attachments: [{ filename: `catering-brief-${order.order_id}.pdf`, content: pdf }],
			resend,
		}),
		sendNotificationSms({
			recipients,
			body: `New ${franchiseName} catering request #${code} at ${order.location_name ?? `location ${order.location_id}`}. Confirm it in the Zorgo dashboard.${OPT_OUT_FOOTER}`,
		}),
		customerHtml
			? sendNotificationEmail({
					recipients: [{ email: order.customer.email!, channels: ["email"] }],
					subject: `Your ${franchiseName} Catering Request — #${code}`,
					html: customerHtml,
					resend,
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
	const customerHtml =
		order.customer.email && !staffOnly
			? await render(CustomerCateringConfirmedEmail({ franchiseName, primaryColor: branding.primary, order }))
			: null;

	const sends = await Promise.all([
		sendNotificationEmail({
			recipients,
			subject: `[${order.location_name}] — ${franchiseName} Catering Order Confirmed — #${code}`,
			// ponytail: one sentence, no react-email template. Build one when it needs more.
			html: `<p>Catering order <strong>#${escapeHtml(code)}</strong> at ${escapeHtml(where)} is confirmed and the card on file has been charged.</p>`,
			resend,
		}),
		sendNotificationSms({
			recipients,
			body: `${franchiseName} catering order #${code} at ${where} is confirmed.${OPT_OUT_FOOTER}`,
		}),
		customerHtml
			? sendNotificationEmail({
					recipients: [{ email: order.customer.email!, channels: ["email"] }],
					subject: `Your ${franchiseName} Catering Order is Confirmed — #${code}`,
					html: customerHtml,
					resend,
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

	const [{ franchiseName }, { data: location }] = await Promise.all([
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

	const html = await render(
		OrderConfirmationEmail({
			order,
			restaurant,
			subtotal: charge.subtotal,
			tax: charge.tax,
			tip: charge.tip,
			total: charge.total,
			discount: charge.discount,
			orderNumber: orderRef(order),
		}),
	);

	const sent = await sendNotificationEmail({
		recipients: [{ email: order.customer.email, channels: ["email"] }],
		subject: `Order Confirmation - ${restaurant.name}`,
		html,
		resend,
	});

	if (!sent.errors.length) {
		event.info(orderEvents.confirmation_email_sent, {
			orderId: order.order_id,
			recipient: order.customer.email,
		});
	}

	return sent;
}
