import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import {
	Access,
	Charge,
	Order,
	OrderItem,
	calculateCharges,
	ORDER_STORE_CONSTANTS,
	mapOrderRow,
	insertOrderItems,
	getSiblingLocations,
	getLocationsForFranchise,
	getOrderComponentBreakdown,
	authorize,
} from "@zorgo/universal";
import { dbSelectionKey, selectionIdentity, selectionKey } from "../../lib/selectionKey";
import { fetchCustomer } from "../../lib/customers";
import { franchiseOfLocation, fetchFranchise } from "../../lib/locations";
import { fetchOrder, repriceOrder } from "@zorgo/backend/orders/fetch";
import { resolveOrderAccess } from "@zorgo/backend/orders/access";
import { attachOrderDetail } from "@zorgo/backend/orders/detail";
import { generateOrderPdf, ORDER_PDF_BRIEF, ORDER_PDF_RECEIPT } from "@zorgo/backend";
import { paginate } from "../../lib/pagination";
import { supabase, redis } from "../../lib/clients";
import { markKitchenDone, voidOrder } from "@zorgo/backend/orders/status";
import {
	resolvePromotion,
	getAmountAlreadyPaid,
	getSettledCharges,
	getStripeAccountIdForLocation,
	orderTimeRequestedToDbTimestamptz,
} from "../../lib/utils";
import { processCardRefund } from "../../lib/refunds";
import { confirmOrder } from "../../lib/confirmOrder";
import { event as backendEvent } from "../server";
import { order as orderEvents } from "@zorgo/backend/log";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

// Columns on `orders` itself. Customer name is deliberately absent: it lives on the
// joined customers row, and ordering a parent by an embedded column does not survive
// range pagination.
const ORDER_SORT_COLUMNS = [
	"time_placed",
	"time_requested",
	"order_code",
	"order_status",
	"total",
] as const;

/**
 * PostgREST parses the or() expression itself, so any character that could terminate a
 * predicate or open a new one has to leave the string before it gets there. Wildcards
 * are ours to add, not the caller's to inject — `_` and `%` included, since ilike reads
 * them as "any one character" and "any run of characters" rather than as literals.
 */
function searchTerm(raw: string): string {
	return raw.replace(/[(),.*:%_"'\\]/g, " ").trim();
}

/**
 * Status is an integer in the column and a label on the screen, so a search for "paid"
 * has to resolve to the codes behind it. Derived from the constant's own key names —
 * a display map here would drift from the one the client renders.
 */
function statusesMatching(term: string): number[] {
	const needle = term.toLowerCase();
	return Object.entries(ORDER_STORE_CONSTANTS.ORDER_STATUS)
		.filter(
			([name, code]) =>
				code !== ORDER_STORE_CONSTANTS.ORDER_STATUS.STAGING &&
				name.toLowerCase().replace(/_/g, " ").includes(needle),
		)
		.map(([, code]) => code);
}

const GetOrdersSchema = z.object({
	franchiseId: z.coerce.number().int().positive().optional(),
	locationId: z.coerce.number().int().positive().optional(),
	customerId: z.coerce.number().int().positive().optional(),
	search: z.string().trim().min(1).optional(),
	/** Comma-separated order_status values. */
	status: z
		.string()
		.optional()
		.transform((raw) =>
			raw
				? raw
						.split(",")
						.map((value) => Number.parseInt(value, 10))
						.filter((value) => Number.isInteger(value))
				: undefined,
		),
	sortBy: z.enum(ORDER_SORT_COLUMNS).default("time_placed"),
	sortDir: z.enum(["asc", "desc"]).default("desc"),
	page: z.coerce.number().int().min(1).default(1),
	pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

// Sole source of orders for the OrderTable component: server-paginated with
// optional customer-name search. Franchise/location are optional filters — when
// omitted, spans every location the caller's token can access.
app.get("/", zValidator("query", GetOrdersSchema), async (c) => {
	const { franchiseId, locationId, customerId, search, status, sortBy, sortDir, page, pageSize } =
		c.req.valid("query");
	const auth = c.get("auth");
	// Portal devs/reps have global access — unbounded unless they pin a franchise/location.
	const isGlobal = auth?.type === "dashboard" && auth.portalRole != null;

	if (franchiseId != null) {
		if (!authorize(auth, { capability: "orders.view", franchiseId, portal: true })) {
			return c.json({ error: "Franchise not accessible" }, 403);
		}
	} else if (locationId != null) {
		const locationFranchiseId = await franchiseOfLocation(locationId);
		if (
			!authorize(auth, {
				capability: "orders.view",
				franchiseId: locationFranchiseId,
				locationId,
				portal: true,
			})
		) {
			return c.json({ error: "Location not accessible" }, 403);
		}
	} else if (auth?.type !== "device") {
		// Neither filter named. A global portal caller or a token holding orders.view at
		// some reachable franchise may browse unscoped; device tokens skip this check —
		// the same capability exemption authorize() itself grants them — because the
		// result set below is still clamped to their own locationIds.
		const holdsOrdersView =
			authorize(auth, { capability: "orders.view", portal: true, franchiseId: null }) ||
			(auth?.franchiseIds ?? []).some((fid) =>
				authorize(auth, { capability: "orders.view", franchiseId: fid }),
			);
		if (!holdsOrdersView) return c.json({ error: "Forbidden" }, 403);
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

	// One box, four axes: order code, customer name, location name and status label.
	// Name and location live on other tables, so they resolve to id lists first — an
	// inner-join hint on the shared ORDER_SELECT would change every caller's payload.
	// ponytail: single-token ilike; "first last" won't match. Add tsvector if needed.
	let searchOr: string | null = null;
	let term = "";
	if (search) {
		term = searchTerm(search);
		if (!term) return c.json({ rows: [], total: 0, page, pageSize });

		const [customers, locations] = await Promise.all([
			supabase
				.from("customers")
				.select("customer_id")
				.or(`first_name.ilike.%${term}%,last_name.ilike.%${term}%`),
			supabase.from("locations").select("location_id").ilike("name", `%${term}%`),
		]);
		if (customers.error) throw customers.error;
		if (locations.error) throw locations.error;

		const predicates = [`order_code.ilike.*${term}*`];
		const customerIds = (customers.data ?? []).map((row) => row.customer_id);
		if (customerIds.length) predicates.push(`customer_id.in.(${customerIds.join(",")})`);
		const locationMatches = (locations.data ?? []).map((row) => row.location_id);
		if (locationMatches.length)
			predicates.push(`location_id.in.(${locationMatches.join(",")})`);
		const statusMatches = statusesMatching(term);
		if (statusMatches.length)
			predicates.push(`order_status.in.(${statusMatches.join(",")})`);

		searchOr = predicates.join(",");
	}

	// Hiding QA accounts is a production concern. In development they are the only accounts
	// there are — every order placed against a local backend is one — so applying the
	// exclusion here empties the table exactly when someone is watching an order land.
	// `not.in` alone would also drop guest orders, whose customer_id is null.
	const excludeTestCustomers =
		process.env.NODE_ENV === "development"
			? null
			: `customer_id.is.null,customer_id.not.in.(${ORDER_STORE_CONSTANTS.TEST_CUSTOMER_IDS.join(",")})`;

	const applyFilters = <T extends { in: any; eq: any; neq: any }>(q: T): T => {
		let query: any = q;
		if (locationIds != null) query = query.in("location_id", locationIds);
		if (customerId != null) query = query.eq("customer_id", customerId);
		if (searchOr) query = query.or(searchOr);
		if (status?.length) query = query.in("order_status", status);
		// A STAGING row is a cart, not an order: the POS writes one the moment items are
		// added, and every catering request is born STAGING and only becomes REQUESTED on
		// submit. Listing them puts hundreds of abandoned carts in front of a manager, none
		// of which are actionable. The POS already drops them client-side (`isVisibleOrder`);
		// this is the same rule, applied where the rows are counted as well as read.
		query = query.neq("order_status", ORDER_STORE_CONSTANTS.ORDER_STATUS.STAGING);
		return excludeTestCustomers ? query.or(excludeTestCustomers) : query;
	};

	// Typing a whole order code is a lookup, not a filter: that row leads the first page
	// instead of sitting wherever the active sort drops it. A code identifies one order,
	// so the paging below only ever has to shift by one.
	let pinned: Order | null = null;
	if (term) {
		const { data, error } = await (
			applyFilters(
				supabase.from("orders").select(ORDER_STORE_CONSTANTS.ORDER_SELECT),
			) as any
		)
			.ilike("order_code", term)
			.limit(1);
		if (error) throw error;
		if (data?.length) pinned = mapOrderRow(data[0]);
	}
	const pinnedId = pinned?.order_id ?? null;

	const result = await paginate<Order>(
		page,
		pageSize,
		async (limit, offset) => {
			// The pinned row takes the first slot of page 1, so the rest shift back one:
			// page 1 asks for one fewer row, and every later page starts one earlier.
			const take = pinnedId != null && page === 1 ? limit - 1 : limit;
			const from = pinnedId != null && page > 1 ? offset - 1 : offset;
			// A page with room for nothing but the pinned row must not ask for a
			// negative range.
			if (take <= 0) return pinned ? [pinned] : [];

			let query: any = applyFilters(
				supabase.from("orders").select(ORDER_STORE_CONSTANTS.ORDER_SELECT),
			);
			// Excluded from the body so the pin does not show up twice.
			if (pinnedId != null) query = query.neq("order_id", pinnedId);

			const { data, error } = await query
				.order(sortBy, { ascending: sortDir === "asc", nullsFirst: false })
				// Tiebreaker, not a preference: rows sharing a sort value have no inherent
				// order, so without it the same row can appear on two pages while another
				// is skipped entirely.
				.order("order_id", { ascending: false })
				.range(from, from + take - 1);
			if (error) throw error;
			const rows = (data ?? []).map(mapOrderRow);
			return pinned && page === 1 ? [pinned, ...rows] : rows;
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
	computedTotals: Charge,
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
		service_fee: computedTotals.service_fee,
		delivery_fee: computedTotals.delivery_fee,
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
			.select("order_item_id, rule_id, item_id, quantity, upcharge_price, portion")
			.in("order_item_id", orderItemIds),
		supabase
			.from("order_item_selected_components")
			.select("order_item_id, rule_id, component_id, quantity, upcharge_price, portion")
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

	// A PriceError here is a bad payload; the app's onError turns it into a 400.
	incomingOrder.items = await repriceOrder(incomingOrder.items);

	const computedTotals = calculateCharges(
		incomingOrder,
		await resolvePromotion(incomingOrder, supabase),
	);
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
			const existingKeys = new Set([
				...dbSItems.map((s) => selectionIdentity("item", s.item_id, s.rule_id, s.portion)),
				...dbSComps.map((s) => selectionIdentity("component", s.component_id, s.rule_id, s.portion)),
			]);

			const annotatedSelections = (incomingItem.selections ?? []).map((rule) => ({
				...rule,
				selections: rule.selections.map((sel) => {
					const key = selectionIdentity(sel.type, sel.id, rule.rule_id ?? 0, sel.portion);
					return existingKeys.has(key) ? sel : { ...sel, status: "added" as const };
				}),
			}));

			const incomingKeys = new Set(
				(incomingItem.selections ?? []).flatMap((r) =>
					r.selections.map((s) => selectionIdentity(s.type, s.id, r.rule_id ?? 0, s.portion)),
				),
			);

			const dropped = [
				...dbSItems.map((s) => ({ type: "item" as const, id: s.item_id, rule_id: s.rule_id, quantity: s.quantity, upcharge: s.upcharge_price, portion: s.portion })),
				...dbSComps.map((s) => ({ type: "component" as const, id: s.component_id, rule_id: s.rule_id, quantity: s.quantity, upcharge: s.upcharge_price, portion: s.portion })),
			].filter((s) => !incomingKeys.has(selectionIdentity(s.type, s.id, s.rule_id, s.portion)));

			for (const s of dropped) {
				const removed = { type: s.type, id: s.id, quantity: s.quantity, upcharge: s.upcharge, portion: s.portion ?? null, name: "", status: "removed" as const };
				const existingRule = annotatedSelections.find((r) => r.rule_id === s.rule_id);
				if (existingRule) existingRule.selections.push(removed);
				else annotatedSelections.push({ rule_id: s.rule_id, selections: [removed] });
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
			service_fee: computedTotals.service_fee,
			delivery_fee: computedTotals.delivery_fee || null,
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
					selectedItems.push({ order_item_id: oid, rule_id: rule.rule_id ?? 0, item_id: sel.id, quantity: sel.quantity, upcharge_price: sel.upcharge, portion: sel.portion ?? null });
				} else {
					selectedComponents.push({ order_item_id: oid, rule_id: rule.rule_id ?? 0, component_id: sel.id, quantity: sel.quantity, upcharge_price: sel.upcharge, portion: sel.portion ?? null });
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

	return c.json({ success: true });
});

const RescheduleOrderSchema = z.object({ time_requested: z.string().datetime() });

app.post("/:orderId/reschedule", zValidator("json", RescheduleOrderSchema), async (c) => {
	const auth = c.get("auth");
	if (auth?.type !== "device") return c.json({ error: "POS authentication required" }, 403);

	const orderId = parseOrderId(c.req.param("orderId"));
	if (!orderId) return c.json({ error: "Invalid orderId" }, 400);

	const existingOrder = await fetchOrder(orderId);
	if (!existingOrder) return c.json({ error: "Order not found" }, 404);
	if (!authorize(auth, { locationId: existingOrder.location_id })) {
		return c.json({ error: "Unauthorized to reschedule this order" }, 403);
	}
	if (existingOrder.order_status === ORDER_STORE_CONSTANTS.ORDER_STATUS.CANCELLED)
		return c.json({ error: "Order is already cancelled" }, 400);

	const { time_requested } = c.req.valid("json");
	const placedAt = new Date(existingOrder.time_placed);
	const oldTime = toDbTimeRequested(existingOrder.time_requested, placedAt);
	const newTime = toDbTimeRequested(time_requested, placedAt);

	await supabase
		.from("orders")
		.update({ time_requested: newTime, updated_at: new Date().toISOString() })
		.eq("order_id", orderId)
		.throwOnError();

	const afterOrder = await fetchOrder(orderId);
	if (!afterOrder) throw new Error("Rescheduled order could not be reloaded.");

	if (oldTime !== newTime) {
		const franchiseId = await franchiseOfLocation(existingOrder.location_id);
		if (franchiseId) {
			backendEvent.info(orderEvents.rescheduled, {
				orderId,
				franchiseId,
				locationId: existingOrder.location_id,
				oldTime,
				newTime,
			});
		}
	}

	return c.json({ order: afterOrder });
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
	const orderId = parseOrderId(c.req.param("orderId"));
	if (!orderId) return c.json({ error: "Invalid orderId" }, 400);

	// A dashboard/POS caller confirms under their own session; an emailed order link sends
	// its token in the body instead and is resolved to that holder's own live access.
	const body = await c.req.json().catch(() => ({}) as Record<string, unknown>);
	const token = typeof body.token === "string" ? body.token : undefined;

	let access: Access | undefined;
	if (token) {
		const resolved = await resolveOrderAccess(redis, token);
		if (!resolved || resolved.orderId !== orderId) {
			return c.json({ error: "Invalid or expired confirmation link" }, 401);
		}
		access = resolved.access;
	} else {
		access = c.get("auth");
	}

	const existingOrder = await fetchOrder(orderId);
	if (!existingOrder) return c.json({ error: "Order not found" }, 404);

	const result = await confirmOrder(existingOrder, access);
	return c.json(result.body, result.status);
});

app.get("/:orderId/detail", async (c) => {
	const auth = c.get("auth");
	if (!auth) return c.json({ error: "Unauthorized" }, 403);

	const orderId = parseOrderId(c.req.param("orderId"));
	if (!orderId) return c.json({ error: "Invalid orderId" }, 400);

	const order = await fetchOrder(orderId);
	if (!order) return c.json({ error: "Order not found" }, 404);

	const franchiseId = await franchiseOfLocation(order.location_id);
	if (
		!authorize(auth, {
			capability: "orders.view",
			franchiseId,
			locationId: order.location_id,
			portal: true,
		})
	) {
		return c.json({ error: "Unauthorized" }, 403);
	}

	const detailedOrder = await attachOrderDetail(order, franchiseId);
	return c.json({ order: detailedOrder });
});

const OrderPdfQuerySchema = z.object({ variant: z.enum(["brief", "receipt"]).default("brief") });

app.get("/:orderId/pdf", zValidator("query", OrderPdfQuerySchema), async (c) => {
	const auth = c.get("auth");
	if (!auth) return c.json({ error: "Unauthorized" }, 403);

	const orderId = parseOrderId(c.req.param("orderId"));
	if (!orderId) return c.json({ error: "Invalid orderId" }, 400);

	const order = await fetchOrder(orderId);
	if (!order) return c.json({ error: "Order not found" }, 404);

	const franchiseId = await franchiseOfLocation(order.location_id);
	if (
		!authorize(auth, {
			capability: "orders.view",
			franchiseId,
			locationId: order.location_id,
			portal: true,
		})
	) {
		return c.json({ error: "Unauthorized" }, 403);
	}

	const franchise = franchiseId ? await fetchFranchise(franchiseId) : null;
	if (!franchise) return c.json({ error: "Franchise not found" }, 404);

	const { variant } = c.req.valid("query");
	const pdf = await generateOrderPdf(order, franchise, {
		components: getOrderComponentBreakdown(order),
		sections: variant === "receipt" ? ORDER_PDF_RECEIPT : ORDER_PDF_BRIEF,
	});

	return c.body(new Uint8Array(pdf), 200, {
		"Content-Type": "application/pdf",
		"Content-Disposition": `attachment; filename="order-${orderId}-${variant}.pdf"`,
	});
});

export default app;
