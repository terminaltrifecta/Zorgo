import express from "express";
import { v4 as uuidv4 } from "uuid";
import {
	Order,
	OrderItem,
	OrderModifyCommitRequest,
	OrderModifyCommitResponse,
	OrderModifyPaymentAction,
	OrderModifyPaymentImpact,
	OrderModifyPreviewRequest,
	OrderModifyPreviewResponse,
	getOrder,
} from "@zorgo/universal";
import { supabase } from "../../lib/clients";
import {
	calculateOrderTotal,
	getGuestCustomerId,
	getAmountAlreadyPaid,
	getSettledCharges,
	isGuestCustomer,
	getStripeAccountIdForLocation,
	orderTimeRequestedToDbTimestamptz,
} from "../../lib/utils";
import { refundChargeWithAmount } from "./refund";

const router = express.Router();

function setCors(res: express.Response) {
	res.setHeader("Access-Control-Allow-Origin", "*");
	res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
	res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
}

function parseOrderId(raw: string): number | null {
	const orderId = Number.parseInt(raw, 10);
	return Number.isFinite(orderId) && orderId > 0 ? orderId : null;
}

/** When the client omits `server_id`, leave the DB column unchanged on modify. */
function serverIdUpdateFromIncomingOrder(
	incoming: Order,
): Partial<Pick<Order, "server_id">> {
	if (!Object.prototype.hasOwnProperty.call(incoming, "server_id")) {
		return {};
	}
	const v = incoming.server_id;
	if (v === null) {
		return { server_id: null };
	}
	const n = Number(v);
	if (Number.isInteger(n) && n > 0) {
		return { server_id: n };
	}
	return {};
}

function formatMoney(cents: number): string {
	return `$${(cents / 100).toFixed(2)}`;
}

function normalizeItemSignature(item: OrderItem): string {
	const components = (item.components ?? [])
		.map((component) => ({
			id: component.id,
			quantity_servings: component.quantity_servings,
			is_base: component.is_base ?? false,
		}))
		.sort((a, b) => `${a.id}:${a.quantity_servings}:${a.is_base}`.localeCompare(`${b.id}:${b.quantity_servings}:${b.is_base}`));
	const selections = (item.selections ?? [])
		.map((selection) => ({
			rule_id: selection.rule_id,
			group_name: selection.group_name ?? "",
			selections: (selection.selections ?? [])
				.map((entry) => ({
					type: entry.type,
					id: entry.id,
					quantity: entry.quantity,
					upcharge: entry.upcharge,
					name: entry.name,
				}))
				.sort((a, b) =>
					`${a.type}:${a.id}:${a.quantity}:${a.upcharge}:${a.name}`.localeCompare(
						`${b.type}:${b.id}:${b.quantity}:${b.upcharge}:${b.name}`,
					),
				),
		}))
		.sort((a, b) => `${a.rule_id}:${a.group_name}`.localeCompare(`${b.rule_id}:${b.group_name}`));

	return JSON.stringify({
		item_id: item.item_id,
		name: item.name,
		quantity: item.quantity,
		price: item.price,
		comments: item.comments ?? null,
		components,
		selections,
	});
}

function buildVersionedOrderItems(
	previousItems: OrderItem[],
	nextItems: OrderItem[],
	nextVersionCode: number,
): OrderItem[] {
	const previousEntries = previousItems.map((item, index) => ({
		index,
		item,
		signature: normalizeItemSignature(item),
		matched: false,
	}));
	const nextEntries = nextItems.map((item, index) => ({
		index,
		item,
		signature: normalizeItemSignature(item),
		matchedPreviousIndex: -1,
	}));

	for (const nextEntry of nextEntries) {
		const previousMatch = previousEntries.find(
			(previousEntry) =>
				!previousEntry.matched &&
				previousEntry.signature === nextEntry.signature,
		);
		if (!previousMatch) continue;
		previousMatch.matched = true;
		nextEntry.matchedPreviousIndex = previousMatch.index;
	}

	const activeRows = nextEntries.map((entry) => {
		if (entry.matchedPreviousIndex >= 0) {
			const previousMatch = previousEntries[entry.matchedPreviousIndex];
			const lineageCode =
				previousMatch?.item.lineage_code ??
				entry.item.lineage_code ??
				uuidv4();
			return {
				...entry.item,
				order_item_id: undefined,
				version_code: nextVersionCode,
				lineage_code: lineageCode,
				change_type: "unchanged" as const,
			};
		}

		return {
			...entry.item,
			order_item_id: undefined,
			version_code: nextVersionCode,
			lineage_code: entry.item.lineage_code ?? uuidv4(),
			change_type: "added" as const,
		};
	});

	const removedRows = previousEntries
		.filter((entry) => !entry.matched)
		.map((entry) => ({
			...entry.item,
			order_item_id: undefined,
			version_code: nextVersionCode,
			lineage_code: entry.item.lineage_code ?? `legacy-${entry.item.order_item_id ?? uuidv4()}`,
			change_type: "removed" as const,
		}));

	return [...activeRows, ...removedRows];
}

function buildPaymentImpact(
	order: Order,
	updatedTotal: number,
): OrderModifyPaymentImpact {
	const settledCharges = getSettledCharges(order);
	const amountAlreadyPaid = getAmountAlreadyPaid(settledCharges);
	const deltaCents = updatedTotal - amountAlreadyPaid;
	const hasSettledCharges = settledCharges.length > 0;
	const hasRefundableCardSettlement = settledCharges.some(
		(charge) => charge.payment_method !== "cash" && !!charge.charge_id,
	);
	const hasCashSettlement = settledCharges.some(
		(charge) => charge.payment_method === "cash",
	);

	let action: OrderModifyPaymentAction = "none";
	let message = "Order updated. No immediate payment action is required.";

	if (deltaCents > 0) {
		action = "collect_additional_payment";
		message = `${formatMoney(deltaCents)} remains due after this change.`;
	} else if (deltaCents < 0) {
		const refundAmount = Math.abs(deltaCents);
		action = hasRefundableCardSettlement
			? "refund_processed"
			: hasCashSettlement
				? "cash_payout_required"
				: "refund_processed";
		message = hasRefundableCardSettlement
			? `Refund ${formatMoney(refundAmount)} back to the customer's card.`
			: hasCashSettlement
				? `Return ${formatMoney(refundAmount)} in cash and record the payout.`
				: `Refund ${formatMoney(refundAmount)} to the customer before finishing.`;
	} else if (hasSettledCharges) {
		message = "This order has already been paid. Confirm the update to continue.";
	}

	return {
		amount_already_paid: amountAlreadyPaid,
		updated_total: updatedTotal,
		delta_cents: deltaCents,
		requires_confirmation: hasSettledCharges,
		action,
		message,
		overpaid_cash_requires_drawer:
			action === "cash_payout_required" ? true : undefined,
	};
}

async function resolveCustomerId(
	order: Order,
	existingOrder?: Order,
): Promise<number> {
	const customer = order.customer;
	let customerId = customer.customer_id;
	const phoneNumber =
		customer.phone && customer.phone !== "0"
			? Number.parseInt(String(customer.phone).replace(/\D/g, ""), 10)
			: null;

	if (isGuestCustomer(customer) || isGuestCustomer(existingOrder?.customer)) {
		if (
			existingOrder?.customer?.customer_id &&
			isGuestCustomer(existingOrder.customer)
		) {
			return existingOrder.customer.customer_id;
		}
		return getGuestCustomerId(supabase);
	}

	if (!customerId && phoneNumber) {
		const { data: existingCustomer } = await supabase
			.from("customers")
			.select("customer_id")
			.eq("phone_number", phoneNumber)
			.maybeSingle();
		customerId = existingCustomer?.customer_id;
	}

	if (customerId) {
		const { error } = await supabase
			.from("customers")
			.update({
				first_name: customer.first_name,
				last_name: customer.last_name,
				email: customer.email ?? null,
				phone_number: phoneNumber,
				allow_marketing: customer.allow_marketing ?? false,
			})
			.eq("customer_id", customerId);
		if (error) throw error;
		return customerId;
	}

	const { data, error } = await supabase
		.from("customers")
		.insert({
			first_name: customer.first_name,
			last_name: customer.last_name,
			email: customer.email ?? null,
			phone_number: phoneNumber,
			allow_marketing: customer.allow_marketing ?? false,
		})
		.select("customer_id")
		.single();
	if (error) throw error;
	return data.customer_id;
}

function normalizeEditedOrder(
	orderId: number,
	existingOrder: Order,
	incomingOrder: Order,
	computedTotals: Awaited<ReturnType<typeof calculateOrderTotal>>,
): Order {
	return {
		...existingOrder,
		...incomingOrder,
		order_id: orderId,
		location_id: existingOrder.location_id,
		method_id: existingOrder.method_id,
		charges: existingOrder.charges,
		time_placed: existingOrder.time_placed,
		revision: existingOrder.revision,
		subtotal: computedTotals.subtotal,
		total: computedTotals.total,
		tax: computedTotals.tax,
		service_fee: computedTotals.serviceFee,
		discount: computedTotals.discount,
	};
}

function toDbTimeRequested(
	timeRequested: Order["time_requested"],
	placedAt: Date,
): string | null {
	if (timeRequested == null) return null;
	if (typeof timeRequested === "number") {
		return orderTimeRequestedToDbTimestamptz(timeRequested, placedAt);
	}

	const asDate = new Date(timeRequested as string | Date);
	return Number.isNaN(asDate.getTime()) ? null : asDate.toISOString();
}

async function insertVersionedOrderItems(
	orderId: number,
	items: OrderItem[],
	versionCode: number,
) {
	if (items.length === 0) return;

	// 1. Batch insert all order_item rows at once
	const { data: insertedItems, error: itemsError } = await supabase
		.from("order_items")
		.insert(
			items.map((item) => ({
				order_id: orderId,
				item_id: item.item_id,
				quantity: item.quantity,
				price_at_order: item.price,
				comments: item.comments || null,
				version_code: versionCode,
				change_type: item.change_type ?? "unchanged",
				lineage_code: item.lineage_code ?? uuidv4(),
			})),
		)
		.select("order_item_id");

	if (itemsError) throw itemsError;

	// 2. Build join-table rows using the returned IDs (Postgres returns in insert order)
	const components: any[] = [];
	const selectedItems: any[] = [];
	const selectedComponents: any[] = [];

	for (let i = 0; i < items.length; i++) {
		const item = items[i];
		const orderItemId = insertedItems[i].order_item_id;

		for (const component of item.components ?? []) {
			components.push({
				order_item_id: orderItemId,
				component_id: component.id,
				quantity_servings: component.quantity_servings,
				is_base: component.is_base,
			});
		}

		for (const rule of item.selections ?? []) {
			for (const selection of rule.selections ?? []) {
				if (selection.type === "item") {
					selectedItems.push({
						order_item_id: orderItemId,
						rule_id: rule.rule_id ?? 0,
						item_id: selection.id,
						quantity: selection.quantity,
						upcharge_price: selection.upcharge,
					});
				} else if (selection.type === "component") {
					selectedComponents.push({
						order_item_id: orderItemId,
						rule_id: rule.rule_id ?? 0,
						component_id: selection.id,
						quantity: selection.quantity,
						upcharge_price: selection.upcharge,
					});
				}
			}
		}
	}

	// 3. Batch insert all join-table rows in parallel
	await Promise.all([
		components.length > 0
			? supabase.from("order_item_components").insert(components).throwOnError()
			: Promise.resolve(),
		selectedItems.length > 0
			? supabase.from("order_item_selected_items").insert(selectedItems).throwOnError()
			: Promise.resolve(),
		selectedComponents.length > 0
			? supabase.from("order_item_selected_components").insert(selectedComponents).throwOnError()
			: Promise.resolve(),
	]);
}

async function voidPendingCharges(orderId: number): Promise<boolean> {
	const { data, error } = await supabase
		.from("charges")
		.update({ charge_status: 4 })
		.eq("order_id", orderId)
		.eq("charge_status", 2)
		.select("id");
	if (error) throw error;
	return (data?.length ?? 0) > 0;
}

async function processCardRefund(
	order: Order,
	refundAmount: number,
): Promise<string> {
	let remaining = refundAmount;
	const stripeAccountId = await getStripeAccountIdForLocation(order.location_id);
	const refundableCharges = getSettledCharges(order)
		.filter((charge) => charge.payment_method !== "cash" && !!charge.charge_id)
		.sort(
			(a, b) =>
				new Date(b.created_at ?? 0).getTime() -
				new Date(a.created_at ?? 0).getTime(),
		);

	for (const charge of refundableCharges) {
		if (remaining <= 0) break;
		const available = Math.max(
			0,
			Number(charge.total ?? 0) - Number(charge.tip ?? 0),
		);
		if (available <= 0 || !charge.id || !charge.charge_id) continue;

		const amountForCharge = Math.min(available, remaining);
		await refundChargeWithAmount(
			charge,
			stripeAccountId,
			amountForCharge,
		);

		remaining -= amountForCharge;
		if (remaining <= 0) {
			return `Refunded ${formatMoney(refundAmount)} back to the customer's card.`;
		}
	}

	if (remaining > 0) {
		throw new Error("Unable to refund the full modified-order overpayment.");
	}

	return `Refunded ${formatMoney(refundAmount)} back to the customer's card.`;
}

async function processCashPayout(
	order: Order,
	payoutAmount: number,
	versionCode: number,
): Promise<void> {
	const latestCashCharge = getSettledCharges(order)
		.filter((charge) => charge.payment_method === "cash")
		.sort(
			(a, b) =>
				new Date(b.created_at ?? 0).getTime() -
				new Date(a.created_at ?? 0).getTime(),
		)[0];

	const drawerSessionId = latestCashCharge?.drawer_session_id ?? null;
	const nowIso = new Date().toISOString();

	if (drawerSessionId) {
		const { error: drawerError } = await supabase
			.from("drawer_transactions")
			.insert({
				session_id: drawerSessionId,
				amount: payoutAmount,
				type: "withdrawal",
				note: `Order #${order.order_id} modification payout`,
				created_at: nowIso,
			});
		if (drawerError) throw drawerError;
	}

	const { error: chargeError } = await supabase
		.from("charges")
		.insert({
			order_id: order.order_id,
			version_code: versionCode,
			total: 0,
			subtotal: 0,
			tax: 0,
			tip: 0,
			discount: 0,
			service_fee: 0,
			charge_id: `cash_payout_${order.order_id}_${Date.now()}`,
			charge_status: 3,
			payment_method: "cash",
			refund_amount: payoutAmount,
			refunded_at: nowIso,
			drawer_session_id: drawerSessionId,
		});
	if (chargeError) throw chargeError;
}

async function buildPreview(
	orderId: number,
	requestBody: OrderModifyPreviewRequest | OrderModifyCommitRequest,
) {
	if (!requestBody?.order) {
		throw Object.assign(new Error("Missing order payload."), { statusCode: 400 });
	}
	if (!Array.isArray(requestBody.order.items) || requestBody.order.items.length === 0) {
		throw Object.assign(new Error("Modified order must contain at least one item."), {
			statusCode: 400,
		});
	}

	const existingOrder = await getOrder(orderId, supabase);
	if (!existingOrder) {
		throw Object.assign(new Error("Order not found"), { statusCode: 404 });
	}
	if (existingOrder.method_id !== 3) {
		throw Object.assign(new Error("Only POS orders can be modified."), {
			statusCode: 400,
		});
	}
	if (existingOrder.order_status === 2) {
		throw Object.assign(new Error("Completed orders cannot be modified."), {
			statusCode: 400,
		});
	}

	if (
		requestBody.expectedRevision == null ||
		requestBody.expectedRevision !== (existingOrder.revision ?? 1)
	) {
		throw Object.assign(
			new Error("Order revision mismatch. Reload the order before editing."),
			{ statusCode: 409 },
		);
	}

	const computedTotals = await calculateOrderTotal(requestBody.order, 0.06, supabase);
	const normalizedOrder = normalizeEditedOrder(
		orderId,
		existingOrder,
		requestBody.order,
		computedTotals,
	);
	const paymentImpact = buildPaymentImpact(existingOrder, computedTotals.total);

	return { existingOrder, normalizedOrder, paymentImpact, computedTotals };
}

router.post("/:orderId/modify/preview", async (req: any, res: any) => {
	setCors(res);
	try {
		if ((req as any).auth?.type !== "jwt") {
			return res.status(403).json({ error: "POS authentication required" });
		}

		const orderId = parseOrderId(req.params.orderId);
		if (!orderId) return res.status(400).json({ error: "Invalid orderId" });

		const requestBody = req.body as OrderModifyPreviewRequest;
		const { existingOrder, normalizedOrder, paymentImpact } = await buildPreview(
			orderId,
			requestBody,
		);

		if (!(req as any).auth.locationIds.includes(existingOrder.location_id)) {
			return res.status(403).json({ error: "Unauthorized to modify this order" });
		}

		const response: OrderModifyPreviewResponse = {
			order: normalizedOrder,
			paymentImpact,
			requiresConfirmation: paymentImpact.requires_confirmation,
		};
		return res.status(200).json(response);
	} catch (error: any) {
		return res.status(error.statusCode ?? 500).json({
			error: error.message ?? "Failed to preview order modification",
		});
	}
});

router.post("/:orderId/modify", async (req: any, res: any) => {
	setCors(res);
	try {
		if ((req as any).auth?.type !== "jwt") {
			return res.status(403).json({ error: "POS authentication required" });
		}

		const orderId = parseOrderId(req.params.orderId);
		if (!orderId) return res.status(400).json({ error: "Invalid orderId" });

		const requestBody = req.body as OrderModifyCommitRequest;
		const { existingOrder, normalizedOrder, paymentImpact, computedTotals } =
			await buildPreview(orderId, requestBody);

		if (!(req as any).auth.locationIds.includes(existingOrder.location_id)) {
			return res.status(403).json({ error: "Unauthorized to modify this order" });
		}

		if (
			paymentImpact.requires_confirmation &&
			requestBody.confirmedPaymentImpact !== paymentImpact.action
		) {
			return res.status(409).json({
				error: "Payment impact changed or was not confirmed.",
				paymentImpact,
			});
		}

		const customerId = await resolveCustomerId(normalizedOrder, existingOrder);
		const nextRevision = (existingOrder.revision ?? 1) + 1;
		const nextVersionCode = (existingOrder.version_code ?? 1) + 1;
		let paymentMessage = paymentImpact.message;
		const nextOrderStatus =
			paymentImpact.delta_cents > 0 && paymentImpact.amount_already_paid > 0
				? 7
				: paymentImpact.amount_already_paid > 0
					? 6
					: 1;

		await supabase
			.from("orders")
			.update({
				customer_id: customerId,
				order_type_id: normalizedOrder.type_id,
				order_method: existingOrder.method_id,
				time_requested: toDbTimeRequested(
					normalizedOrder.time_requested,
					new Date(existingOrder.time_placed),
				),
				subtotal: computedTotals.subtotal,
				total: computedTotals.total,
				tax: computedTotals.tax,
				service_fee: computedTotals.serviceFee,
				discount: computedTotals.discount,
				promo_code: normalizedOrder.promo_code ?? null,
				order_status: nextOrderStatus,
				revision: nextRevision,
				version_code: nextVersionCode,
				updated_at: new Date().toISOString(),
				...serverIdUpdateFromIncomingOrder(requestBody.order),
			})
			.eq("order_id", orderId)
			.eq("revision", existingOrder.revision ?? 1)
			.throwOnError();

		const versionedRows = buildVersionedOrderItems(
			existingOrder.items ?? [],
			normalizedOrder.items ?? [],
			nextVersionCode,
		);
		await insertVersionedOrderItems(orderId, versionedRows, nextVersionCode);
		const didVoidPendingCharges = await voidPendingCharges(orderId);

		if (paymentImpact.action === "refund_processed" && paymentImpact.delta_cents < 0) {
			paymentMessage = await processCardRefund(
				existingOrder,
				Math.abs(paymentImpact.delta_cents),
			);
		}

		if (
			paymentImpact.action === "cash_payout_required" &&
			paymentImpact.delta_cents < 0
		) {
			await processCashPayout(
				existingOrder,
				Math.abs(paymentImpact.delta_cents),
				nextVersionCode,
			);
			paymentMessage = `Removed ${formatMoney(
				Math.abs(paymentImpact.delta_cents),
			)} from the drawer for this customer payout.`;
		}

		const afterOrder = await getOrder(orderId, supabase);
		if (!afterOrder) {
			throw new Error("Modified order could not be reloaded.");
		}

		const response: OrderModifyCommitResponse = {
			order: afterOrder,
			paymentImpact: {
				...paymentImpact,
				message: paymentMessage,
				updated_total: afterOrder.total ?? paymentImpact.updated_total,
			},
			requiresConfirmation: paymentImpact.requires_confirmation,
			paymentAction: paymentImpact.action,
			didRefund: paymentImpact.action === "refund_processed",
			didVoidPendingCharges,
			cashPayoutAmount:
				paymentImpact.action === "cash_payout_required"
					? Math.abs(paymentImpact.delta_cents)
					: undefined,
		};
		return res.status(200).json(response);
	} catch (error: any) {
		return res.status(error.statusCode ?? 500).json({
			error: error.message ?? "Failed to modify order",
		});
	}
});

router.options("/:orderId/modify", (_req, res) => {
	setCors(res);
	res.status(200).end();
});

router.options("/:orderId/modify/preview", (_req, res) => {
	setCors(res);
	res.status(200).end();
});

export default router;
