import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import {
	Order,
	OrderItem,
	DetailedOrder,
	ORDER_STORE_CONSTANTS,
	mapOrderRow,
	insertOrderItems,
	getSiblingLocations,
	updateOrder,
	getLocationsForFranchise,
	authorize,
} from "@zorgo/universal";
import { fetchCustomer } from "../../lib/customers";
import { franchiseOfLocation } from "../../lib/locations";
import { fetchOrder } from "@zorgo/backend/orders/fetch";
import { paginate } from "../../lib/pagination";
import { supabase, resend } from "../../lib/clients";
import { sendCateringConfirmedEmail } from "@zorgo/backend";
import { markKitchenDone, voidOrder } from "@zorgo/backend/orders/status";
import { retractOrder } from "@zorgo/backend/integrations/outbound";
import {
	calculateOrderTotal,
	getAmountAlreadyPaid,
	getSettledCharges,
	getStripeAccountIdForLocation,
	orderTimeRequestedToDbTimestamptz,
} from "../../lib/utils";
import { processCardRefund } from "../../lib/refunds";
import { chargeCateringOrder } from "../../lib/cateringCharge";
import { log, event as backendEvent } from "../server";
import { order as orderEvents } from "@zorgo/backend/log";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

const GetOrdersSchema = z.object({
	franchiseId: z.coerce.number().int().positive().optional(),
	locationId: z.coerce.number().int().positive().optional(),
	customerId: z.coerce.number().int().positive().optional(),
	search: z.string().trim().min(1).optional(),
	page: z.coerce.number().int().min(1).default(1),
	pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

// Sole source of orders for the OrderTable component: server-paginated with
// optional customer-name search. Franchise/location are optional filters — when
// omitted, spans every location the caller's token can access.
app.get("/", zValidator("query", GetOrdersSchema), async (c) => {
	const { franchiseId, locationId, customerId, search, page, pageSize } =
		c.req.valid("query");
	const auth = c.get("auth");
	// Portal devs/reps have global access — unbounded unless they pin a franchise/location.
	const isGlobal = auth?.type === "dashboard" && auth.portalRole != null;

	if (franchiseId != null && !authorize(auth, { franchiseId, portal: true })) {
		return c.json({ error: "Franchise not accessible" }, 403);
	}

	// Resolve the location scope. null ⇒ no location filter (global dev, no franchise/location pin).
	let locationIds: number[] | null;
	if (isGlobal) {
		if (locationId != null) locationIds = [locationId];
		else if (franchiseId != null) locationIds = await getLocationsForFranchise(franchiseId);
		else locationIds = null;
	} else if (franchiseId != null) {
		const franchiseLocations = await getLocationsForFranchise(franchiseId);
		locationIds =
			locationId != null
				? franchiseLocations.filter((id) => id === locationId)
				: franchiseLocations;
	} else {
		locationIds =
			locationId != null
				? auth!.locationIds.filter((id) => id === locationId)
				: auth!.locationIds;
	}
	if (locationIds != null && locationIds.length === 0) {
		return c.json({ rows: [], total: 0, page, pageSize });
	}

	// Name search resolves to matching customer_ids first, then filters orders —
	// avoids an inner-join hint on the shared ORDER_SELECT.
	// ponytail: single-token ilike; "first last" won't match. Add tsvector if needed.
	let searchCustomerIds: number[] | null = null;
	if (search) {
		const { data: customers, error } = await supabase
			.from("customers")
			.select("customer_id")
			.or(`first_name.ilike.%${search}%,last_name.ilike.%${search}%`);
		if (error) throw error;
		searchCustomerIds = (customers ?? []).map((row) => row.customer_id);
		if (searchCustomerIds.length === 0) {
			return c.json({ rows: [], total: 0, page, pageSize });
		}
	}

	// `not.in` alone would also drop guest orders, whose customer_id is null.
	const excludeTestCustomers = `customer_id.is.null,customer_id.not.in.(${ORDER_STORE_CONSTANTS.TEST_CUSTOMER_IDS.join(",")})`;

	const applyFilters = <T extends { in: any; eq: any }>(q: T): T => {
		let query: any = q;
		if (locationIds != null) query = query.in("location_id", locationIds);
		if (customerId != null) query = query.eq("customer_id", customerId);
		if (searchCustomerIds != null) query = query.in("customer_id", searchCustomerIds);
		return query.or(excludeTestCustomers);
	};

	const result = await paginate<Order>(
		page,
		pageSize,
		async (limit, offset) => {
			const { data, error } = await applyFilters(
				supabase.from("orders").select(ORDER_STORE_CONSTANTS.ORDER_SELECT),
			)
				.order("time_placed", { ascending: false })
				.range(offset, offset + limit - 1);
			if (error) throw error;
			return (data ?? []).map(mapOrderRow);
		},
		async () => {
			const { count, error } = await applyFilters(
				supabase.from("orders").select("*", { count: "exact", head: true }),
			);
			if (error) throw error;
			return count ?? 0;
		},
	);

	return c.json(result);
});

function parseOrderId(raw: string): number | null {
	const orderId = Number.parseInt(raw, 10);
	return Number.isFinite(orderId) && orderId > 0 ? orderId : null;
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

function toDbTimeRequested(timeRequested: Order["time_requested"], placedAt: Date): string {
	return orderTimeRequestedToDbTimestamptz(timeRequested, placedAt);
}

async function fetchExistingSelections(orderItemIds: number[]): Promise<{
	selectedItems: Map<number, any[]>;
	selectedComponents: Map<number, any[]>;
}> {
	const [selectedItemsResult, selectedComponentsResult] = await Promise.all([
		supabase
			.from("order_item_selected_items")
			.select("order_item_id, rule_id, item_id, quantity, upcharge_price")
			.in("order_item_id", orderItemIds),
		supabase
			.from("order_item_selected_components")
			.select("order_item_id, rule_id, component_id, quantity, upcharge_price")
			.in("order_item_id", orderItemIds),
	]);

	if (selectedItemsResult.error) throw selectedItemsResult.error;
	if (selectedComponentsResult.error) throw selectedComponentsResult.error;

	const selectedItems = new Map<number, any[]>();
	for (const row of selectedItemsResult.data ?? []) {
		const list = selectedItems.get(row.order_item_id) ?? [];
		list.push(row);
		selectedItems.set(row.order_item_id, list);
	}

	const selectedComponents = new Map<number, any[]>();
	for (const row of selectedComponentsResult.data ?? []) {
		const list = selectedComponents.get(row.order_item_id) ?? [];
		list.push(row);
		selectedComponents.set(row.order_item_id, list);
	}

	return { selectedItems, selectedComponents };
}

function selectionKey(rules: OrderItem["selections"]): string {
	return JSON.stringify(
		(rules ?? [])
			.map((r) => ({
				rule_id: r.rule_id,
				selections: [...(r.selections ?? [])]
					.sort((a, b) => `${a.type}:${a.id}`.localeCompare(`${b.type}:${b.id}`))
					.map((s) => ({ type: s.type, id: s.id, quantity: s.quantity, upcharge: s.upcharge })),
			}))
			.sort((a, b) => a.rule_id - b.rule_id),
	);
}

function dbSelectionKey(selectedItems: any[], selectedComponents: any[]): string {
	const combined = [
		...selectedItems.map((r) => ({ type: "item", id: r.item_id, quantity: r.quantity, upcharge: r.upcharge_price, rule_id: r.rule_id })),
		...selectedComponents.map((r) => ({ type: "component", id: r.component_id, quantity: r.quantity, upcharge: r.upcharge_price, rule_id: r.rule_id })),
	];
	return JSON.stringify(
		combined
			.map((s) => ({ type: s.type, id: s.id, quantity: s.quantity, upcharge: s.upcharge, rule_id: s.rule_id }))
			.sort((a, b) => `${a.rule_id}:${a.type}:${a.id}`.localeCompare(`${b.rule_id}:${b.type}:${b.id}`)),
	);
}

app.post("/:orderId/modify", async (c) => {
	const auth = c.get("auth");
	if (auth?.type !== "device") return c.json({ error: "POS authentication required" }, 403);

	const orderId = parseOrderId(c.req.param("orderId"));
	if (!orderId) return c.json({ error: "Invalid orderId" }, 400);

	const body = await c.req.json();
	const incomingOrder: Order = body?.order;

	if (!incomingOrder) return c.json({ error: "Missing order payload." }, 400);
	if (!Array.isArray(incomingOrder.items) || incomingOrder.items.length === 0) {
		return c.json({ error: "Modified order must contain at least one item." }, 400);
	}

	const existingOrder = await fetchOrder(orderId);
	if (!existingOrder) return c.json({ error: "Order not found" }, 404);
	if (existingOrder.method_id !== 3) return c.json({ error: "Only POS orders can be modified." }, 400);
	if (!authorize(auth, { locationId: existingOrder.location_id })) {
		return c.json({ error: "Unauthorized to modify this order" }, 403);
	}

	const computedTotals = await calculateOrderTotal(incomingOrder, 0.06, supabase);
	const normalizedOrder = normalizeEditedOrder(orderId, existingOrder, incomingOrder, computedTotals);

	const incomingWithId = incomingOrder.items.filter((i) => i.order_item_id);
	const incomingWithoutId = incomingOrder.items.filter((i) => !i.order_item_id);
	const incomingKeptIds = new Set(incomingWithId.map((i) => i.order_item_id!));

	const removedItems: OrderItem[] = (existingOrder.items ?? []).filter(
		(i) => i.status !== "removed" && i.order_item_id && !incomingKeptIds.has(i.order_item_id!),
	);
	const removedIds = removedItems.map((i) => i.order_item_id!);

	const existingSelections =
		incomingWithId.length > 0
			? await fetchExistingSelections(incomingWithId.map((i) => i.order_item_id!))
			: { selectedItems: new Map(), selectedComponents: new Map() };

	const modifiedItems: OrderItem[] = [];
	const keptItems: OrderItem[] = [];

	for (const incomingItem of incomingWithId) {
		const oid = incomingItem.order_item_id!;
		const dbSItems = existingSelections.selectedItems.get(oid) ?? [];
		const dbSComps = existingSelections.selectedComponents.get(oid) ?? [];

		const incomingKey = selectionKey(incomingItem.selections);
		const dbKey = dbSelectionKey(dbSItems, dbSComps);

		if (incomingKey === dbKey) {
			keptItems.push(incomingItem);
		} else {
			const existingByKey = new Map<string, any>();
			for (const s of dbSItems) existingByKey.set(`item:${s.rule_id}:${s.item_id}`, s);
			for (const s of dbSComps) existingByKey.set(`component:${s.rule_id}:${s.component_id}`, s);

			const annotatedSelections = (incomingItem.selections ?? []).map((rule) => ({
				...rule,
				selections: rule.selections.map((sel) => {
					const key = `${sel.type}:${rule.rule_id}:${sel.id}`;
					return existingByKey.has(key) ? sel : { ...sel, status: "added" as const };
				}),
			}));

			const incomingKeys = new Set(
				(incomingItem.selections ?? []).flatMap((r) =>
					r.selections.map((s) => `${s.type}:${r.rule_id}:${s.id}`),
				),
			);
			for (const s of dbSItems) {
				const key = `item:${s.rule_id}:${s.item_id}`;
				if (!incomingKeys.has(key)) {
					const existingRule = annotatedSelections.find((r) => r.rule_id === s.rule_id);
					if (existingRule) {
						existingRule.selections.push({ type: "item", id: s.item_id, quantity: s.quantity, upcharge: s.upcharge_price, name: "", status: "removed" });
					} else {
						annotatedSelections.push({ rule_id: s.rule_id, selections: [{ type: "item", id: s.item_id, quantity: s.quantity, upcharge: s.upcharge_price, name: "", status: "removed" }] });
					}
				}
			}
			for (const s of dbSComps) {
				const key = `component:${s.rule_id}:${s.component_id}`;
				if (!incomingKeys.has(key)) {
					const existingRule = annotatedSelections.find((r) => r.rule_id === s.rule_id);
					if (existingRule) {
						existingRule.selections.push({ type: "component", id: s.component_id, quantity: s.quantity, upcharge: s.upcharge_price, name: "", status: "removed" });
					} else {
						annotatedSelections.push({ rule_id: s.rule_id, selections: [{ type: "component", id: s.component_id, quantity: s.quantity, upcharge: s.upcharge_price, name: "", status: "removed" }] });
					}
				}
			}

			modifiedItems.push({ ...incomingItem, status: "modified", selections: annotatedSelections });
		}
	}

	const customerId = await fetchCustomer(normalizedOrder.customer.phone);
	const settledCharges = getSettledCharges(existingOrder);
	const amountAlreadyPaid = getAmountAlreadyPaid(settledCharges);
	const nextOrderStatus =
		computedTotals.total > amountAlreadyPaid && amountAlreadyPaid > 0
			? 7
			: amountAlreadyPaid > 0
				? 6
				: 1;

	await supabase
		.from("orders")
		.update({
			customer_id: customerId,
			order_type_id: normalizedOrder.type_id,
			order_method: existingOrder.method_id,
			time_requested: toDbTimeRequested(normalizedOrder.time_requested, new Date(existingOrder.time_placed)),
			subtotal: computedTotals.subtotal,
			total: computedTotals.total,
			tax: computedTotals.tax,
			service_fee: computedTotals.serviceFee,
			discount: computedTotals.discount,
			promo_code: normalizedOrder.promo_code ?? null,
			order_status: nextOrderStatus,
			updated_at: new Date().toISOString(),
		})
		.eq("order_id", orderId)
		.throwOnError();

	if (removedIds.length > 0) {
		await supabase.from("order_items").update({ status: "removed" }).in("order_item_id", removedIds).throwOnError();
	}

	if (incomingWithoutId.length > 0) {
		await insertOrderItems(orderId, incomingWithoutId, supabase);
	}

	for (const modItem of modifiedItems) {
		const oid = modItem.order_item_id!;
		await Promise.all([
			supabase.from("order_item_selected_items").delete().eq("order_item_id", oid).throwOnError(),
			supabase.from("order_item_selected_components").delete().eq("order_item_id", oid).throwOnError(),
		]);
		const cleanSelections = (modItem.selections ?? []).map((r) => ({
			...r,
			selections: r.selections.filter((s) => s.status !== "removed"),
		}));
		const selectedItems: any[] = [];
		const selectedComponents: any[] = [];
		for (const rule of cleanSelections) {
			for (const sel of rule.selections) {
				if (sel.type === "item") {
					selectedItems.push({ order_item_id: oid, rule_id: rule.rule_id ?? 0, item_id: sel.id, quantity: sel.quantity, upcharge_price: sel.upcharge });
				} else {
					selectedComponents.push({ order_item_id: oid, rule_id: rule.rule_id ?? 0, component_id: sel.id, quantity: sel.quantity, upcharge_price: sel.upcharge });
				}
			}
		}
		await Promise.all([
			selectedItems.length > 0 ? supabase.from("order_item_selected_items").insert(selectedItems).throwOnError() : Promise.resolve(),
			selectedComponents.length > 0 ? supabase.from("order_item_selected_components").insert(selectedComponents).throwOnError() : Promise.resolve(),
		]);
	}

	const hasCardSettlement = settledCharges.some((ch) => ch.payment_method !== "cash" && !!ch.charge_id);
	if (computedTotals.total < amountAlreadyPaid && hasCardSettlement) {
		await processCardRefund(existingOrder, amountAlreadyPaid - computedTotals.total);
	}

	const afterOrder = await fetchOrder(orderId);
	if (!afterOrder) throw new Error("Modified order could not be reloaded.");

	const diffItems: OrderItem[] = [
		...incomingWithoutId,
		...modifiedItems,
		...removedItems.map((i) => ({ ...i, status: "removed" as const })),
	];

	const diff: Order = { ...afterOrder, items: diffItems };

	return c.json({ order: afterOrder, diff });
});

app.post("/:orderId/void", async (c) => {
	const auth = c.get("auth");
	if (auth?.type !== "device") return c.json({ error: "POS authentication required" }, 403);

	const orderId = parseOrderId(c.req.param("orderId"));
	if (!orderId) return c.json({ error: "Invalid orderId" }, 400);

	const existingOrder = await fetchOrder(orderId);
	if (!existingOrder) return c.json({ error: "Order not found" }, 404);
	if (!authorize(auth, { locationId: existingOrder.location_id })) {
		return c.json({ error: "Unauthorized to void this order" }, 403);
	}
	if (existingOrder.order_status === ORDER_STORE_CONSTANTS.ORDER_STATUS.CANCELLED)
		return c.json({ error: "Order is already cancelled" }, 400);

	const settledCharges = getSettledCharges(existingOrder);
	if (settledCharges.length > 0) {
		return c.json({ error: "Cannot void an order with settled payments. Issue a refund first." }, 400);
	}

	await voidOrder(orderId);
	const canceledFranchiseId = await franchiseOfLocation(existingOrder.location_id);
	if (canceledFranchiseId) {
		backendEvent.info(orderEvents.canceled, {
			orderId,
			franchiseId: canceledFranchiseId,
			locationId: existingOrder.location_id,
			reason: null,
		});
	}
	retractOrder(orderId).catch((err) => log.error(err, `[INTEGRATION] retract enqueue failed for order ${orderId}`));

	return c.json({ success: true });
});

app.post("/:orderId/kitchenComplete", async (c) => {
	const auth = c.get("auth");
	if (auth?.type !== "device") return c.json({ error: "Device authentication required" }, 403);

	const orderId = parseOrderId(c.req.param("orderId"));
	if (!orderId) return c.json({ error: "Invalid orderId" }, 400);

	const existingOrder = await fetchOrder(orderId);
	if (!existingOrder) return c.json({ error: "Order not found" }, 404);
	if (!authorize(auth, { locationId: existingOrder.location_id })) {
		return c.json({ error: "Unauthorized" }, 403);
	}

	const result = await markKitchenDone(orderId);
	if (!result.ok) {
		return c.json({ ok: false, status: result.status, error: "stale_device_state" }, 409);
	}
	return c.json(result);
});

app.post("/:orderId/confirm", async (c) => {
	const auth = c.get("auth");
	if (auth?.type !== "device" && auth?.type !== "dashboard") {
		return c.json({ error: "Authentication required" }, 403);
	}

	const orderId = parseOrderId(c.req.param("orderId"));
	if (!orderId) return c.json({ error: "Invalid orderId" }, 400);

	const existingOrder = await fetchOrder(orderId);
	if (!existingOrder) return c.json({ error: "Order not found" }, 404);
	// Answered at *this order's* franchise, which is only knowable from the order —
	// so the check runs here rather than as a requireAccess guard in front of a
	// second fetchOrder.
	const franchiseId = await franchiseOfLocation(existingOrder.location_id);
	if (
		!authorize(auth, {
			capability: "catering.confirm",
			franchiseId,
			locationId: existingOrder.location_id,
			portal: true,
		})
	) {
		return c.json({ error: "Forbidden" }, 403);
	}
	if (existingOrder.order_status === ORDER_STORE_CONSTANTS.ORDER_STATUS.CANCELLED) {
		return c.json({ error: "Cannot confirm a cancelled order" }, 400);
	}
	const promotableStatus = existingOrder.is_catering
		? ORDER_STORE_CONSTANTS.ORDER_STATUS.REQUESTED
		: ORDER_STORE_CONSTANTS.ORDER_STATUS.STAGING;
	if (existingOrder.order_status !== promotableStatus) {
		return c.json({ success: true }); // already promoted, no-op
	}

	if (existingOrder.is_catering) {
		if (!franchiseId) return c.json({ error: "Franchise context required to confirm catering order." }, 400);

		const { paymentIntentId } = await chargeCateringOrder(existingOrder, Number(franchiseId));
		const scope = { orderId, franchiseId: Number(franchiseId), locationId: existingOrder.location_id };
		backendEvent.info(orderEvents.catering.confirmed, auth.type === "device"
			? { ...scope, via: "pos", deviceId: auth.deviceId }
			: { ...scope, via: "dashboard", userId: auth.userId });
		sendCateringConfirmedEmail(existingOrder, Number(franchiseId), { supabase, resend })
			.then((recipient) => {
				if (recipient) backendEvent.info(orderEvents.confirmation_email_sent, { orderId, recipient });
			})
			.catch((err) => log.error(err, "[sendCateringConfirmedEmail]"));
		return c.json({ success: true, paymentIntentId });
	}

	await updateOrder(
		orderId,
		{ order_status: ORDER_STORE_CONSTANTS.ORDER_STATUS.PENDING },
		supabase,
	);
	return c.json({ success: true });
});

app.get("/:orderId/detail", async (c) => {
	const auth = c.get("auth");
	if (!auth) return c.json({ error: "Unauthorized" }, 403);

	const orderId = parseOrderId(c.req.param("orderId"));
	if (!orderId) return c.json({ error: "Invalid orderId" }, 400);

	const order = await fetchOrder(orderId);
	if (!order) return c.json({ error: "Order not found" }, 404);
	if (!authorize(auth, { locationId: order.location_id, portal: true })) {
		return c.json({ error: "Unauthorized" }, 403);
	}

	const { data: events } = await supabase
		.from("events")
		.select("*")
		.eq("order_id", orderId)
		.order("created_at", { ascending: true });

	const detailedOrder: DetailedOrder = { ...order, events: events ?? [] };
	return c.json({ order: detailedOrder });
});

export default app;
