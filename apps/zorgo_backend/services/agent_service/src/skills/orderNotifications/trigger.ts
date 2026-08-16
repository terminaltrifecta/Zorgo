import { render } from "@react-email/render";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
	CustomerCateringConfirmedEmail,
	CustomerCateringRequestEmail,
	FranchiseCateringRequestEmail,
	OPT_OUT_FOOTER,
	OrderConfirmationEmail,
	escapeHtml,
	generateCateringOrderPdf,
	sendNotificationEmail,
	sendNotificationSms,
	subscribersForLocation,
	type NotificationResult,
	type Recipient,
} from "@zorgo/backend";
import { generateToken } from "@zorgo/backend/tokenUtils";
import {
	order as orderEvents,
	buildCateringConfirmUrl,
	getOrder,
	getOrderComponentBreakdown,
	CHARGE_STATUSES,
	type Franchise,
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

const orderCode = (order: Order) => order.order_code ?? String(order.order_id);

const asRecipient = (email: string): Recipient => ({ email, channels: ["email"] });

async function franchiseContext(supabase: SupabaseClient, franchiseId: number) {
	const [{ data: franchise }, { data: branding }] = await Promise.all([
		supabase.from("franchises").select("*").eq("franchise_id", franchiseId).maybeSingle(),
		supabase
			.from("franchise_branding")
			.select("primary")
			.eq("franchise_id", franchiseId)
			.maybeSingle(),
	]);

	return {
		franchise: (franchise as Franchise | null) ?? null,
		franchiseName: (franchise?.name as string | undefined) ?? "Restaurant",
		primaryColor: (branding?.primary as string | null) ?? "#1c1917",
	};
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

	const order = await getOrder(orderId, context.supabase);
	if (!order) {
		return [result(orderId, eventName, { ...EMPTY, errors: [`Order ${orderId} not found`] })];
	}

	switch (eventName) {
		case orderEvents.catering.requested.name:
			return [result(orderId, eventName, await cateringRequested(context, order))];
		case orderEvents.catering.confirmed.name:
			return [result(orderId, eventName, await cateringConfirmed(context, order))];
		case orderEvents.completed.name:
			// Catering has its own confirmed-email flow; this is the walk-up/online receipt.
			if (order.is_catering) return [];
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
): Promise<Outcome> {
	const { supabase, franchiseId } = context;

	const [{ franchise, franchiseName, primaryColor }, recipients] = await Promise.all([
		franchiseContext(supabase, franchiseId),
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
	const code = orderCode(order);

	const [staffHtml, pdf, customerHtml] = await Promise.all([
		render(FranchiseCateringRequestEmail({ franchiseName, primaryColor, confirmUrl, order })),
		generateCateringOrderPdf(order, franchise, getOrderComponentBreakdown(order)),
		order.customer.email
			? render(CustomerCateringRequestEmail({ franchiseName, primaryColor, order }))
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
					recipients: [asRecipient(order.customer.email!)],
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
): Promise<Outcome> {
	const { supabase, franchiseId } = context;

	const [{ franchiseName, primaryColor }, recipients] = await Promise.all([
		franchiseContext(supabase, franchiseId),
		subscribersForLocation(order.location_id, franchiseId, supabase),
	]);

	const code = orderCode(order);
	const where = order.location_name ?? `location ${order.location_id}`;
	const customerHtml = order.customer.email
		? await render(CustomerCateringConfirmedEmail({ franchiseName, primaryColor, order }))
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
					recipients: [asRecipient(order.customer.email!)],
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
	const { supabase } = context;

	if (!order.customer?.email) return EMPTY;

	const charge =
		order.charges.find((c) => c.charge_status === CHARGE_STATUSES.SUCCESS) ?? order.charges[0];
	if (!charge) {
		return { ...EMPTY, errors: [`Order ${order.order_id} has no charge to receipt`] };
	}

	const { data: locationData } = await supabase
		.from("locations")
		.select("name, address, franchises(name)")
		.eq("location_id", order.location_id)
		.maybeSingle();

	const restaurant = {
		name: ((locationData?.franchises as any)?.name as string) || "Restaurant",
		locationName: (locationData?.name as string) || `Location ${order.location_id}`,
		address: locationData?.address as string | undefined,
	};

	const itemNames = await itemDisplayNames(
		Array.from(new Set(order.items.map((it) => it.item_id))),
		supabase,
	);

	const html = await render(
		OrderConfirmationEmail({
			order,
			restaurant,
			subtotal: charge.subtotal,
			tax: charge.tax,
			tip: charge.tip,
			total: charge.total,
			discount: charge.discount,
			orderNumber: orderCode(order),
			itemNames,
		}),
	);

	const sent = await sendNotificationEmail({
		recipients: [asRecipient(order.customer.email)],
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

/**
 * Display name per item with base-item context: "<item> <base>" when a base item has
 * several items under it, otherwise just the base name.
 */
async function itemDisplayNames(
	itemIds: number[],
	supabase: SupabaseClient,
): Promise<Record<number, string>> {
	if (itemIds.length === 0) return {};

	const { data: itemsData, error: itemsError } = await supabase
		.from("items")
		.select("item_id, base_item_id, name")
		.in("item_id", itemIds);
	if (itemsError) throw itemsError;

	const baseIds = Array.from(new Set((itemsData ?? []).map((row: any) => row.base_item_id)));

	const [{ data: siblings, error: siblingsError }, { data: baseData, error: baseError }] =
		await Promise.all([
			supabase.from("items").select("base_item_id, item_id").in("base_item_id", baseIds),
			supabase.from("base_items").select("base_item_id, name").in("base_item_id", baseIds),
		]);
	if (siblingsError) throw siblingsError;
	if (baseError) throw baseError;

	const countByBase = new Map<number, number>();
	for (const row of siblings ?? []) {
		const baseId = row.base_item_id as number;
		countByBase.set(baseId, (countByBase.get(baseId) ?? 0) + 1);
	}

	const nameByBase = new Map<number, string>(
		(baseData ?? []).map((row: any) => [row.base_item_id as number, row.name as string]),
	);

	const result: Record<number, string> = {};
	for (const row of itemsData ?? []) {
		const baseName = nameByBase.get(row.base_item_id as number) ?? "";
		const displayName =
			(countByBase.get(row.base_item_id as number) ?? 0) > 1
				? `${row.name} ${baseName}`
				: baseName || (row.name as string);
		result[row.item_id as number] = displayName.trim();
	}

	return result;
}
