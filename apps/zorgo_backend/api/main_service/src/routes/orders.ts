import express from "express";
import { z } from "zod";
import {
	Order,
	OrderItem,
	ORDER_STORE_CONSTANTS,
	getOrder,
	mapOrderRow,
	insertOrderItems,
	getCustomer,
	getSiblingLocations,
	updateOrder,
} from "@zorgo/universal";
import { supabase } from "../../lib/clients";
import {
	calculateOrderTotal,
	getAmountAlreadyPaid,
	getSettledCharges,
	getStripeAccountIdForLocation,
	orderTimeRequestedToDbTimestamptz,
} from "../../lib/utils";
import { refundChargeWithAmount } from "./refund";
import { getLocationsForFranchise } from "@zorgo/universal";

const router = express.Router();

// ── GET / ─────────────────────────────────────────────────────────────────────
// Returns recent orders for a customer, scoped to the caller's franchise.
const GetOrdersSchema = z.object({
	customerId: z.coerce.number().int().positive(),
	franchiseId: z.coerce.number().int().positive(),
	limit: z.coerce.number().int().min(1).max(50).default(3),
});

router.get(
	"/",
	async (req, res) => {
		const { customerId, franchiseId, limit } = GetOrdersSchema.parse(req.query);
		const auth = req.auth;

		if (!auth.franchiseIds.includes(franchiseId)) {
			res.status(403).json({ error: "Franchise not accessible" });
			return;
		}

		const locationIds = await getLocationsForFranchise(franchiseId);
		if (locationIds.length === 0) {
			res.json({ orders: [] });
			return;
		}

		const { data, error } = await supabase
			.from("orders")
			.select(ORDER_STORE_CONSTANTS.ORDER_SELECT)
			.eq("customer_id", customerId)
			.in("location_id", locationIds)
			.order("time_placed", { ascending: false })
			.limit(limit);

		if (error) throw error;

		res.json({ orders: (data ?? []).map(mapOrderRow) });
	},
);

function setCors(res: express.Response) {
	res.setHeader("Access-Control-Allow-Origin", "*");
	res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
	res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
}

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

async function processCardRefund(
	order: Order,
	refundAmount: number,
): Promise<void> {
	let remaining = refundAmount;
	const stripeAccountId = await getStripeAccountIdForLocation(
		order.location_id,
	);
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
		await refundChargeWithAmount(charge, stripeAccountId, amountForCharge);
		remaining -= amountForCharge;
	}

	if (remaining > 0) {
		throw new Error("Unable to refund the full modified-order overpayment.");
	}
}

// Fetch existing junction rows for a set of order_item_ids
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

// Serialize incoming selections to a stable key for comparison
function selectionKey(rules: OrderItem["selections"]): string {
	return JSON.stringify(
		(rules ?? [])
			.map((r) => ({
				rule_id: r.rule_id,
				selections: [...(r.selections ?? [])]
					.sort((a, b) =>
						`${a.type}:${a.id}`.localeCompare(`${b.type}:${b.id}`),
					)
					.map((s) => ({
						type: s.type,
						id: s.id,
						quantity: s.quantity,
						upcharge: s.upcharge,
					})),
			}))
			.sort((a, b) => a.rule_id - b.rule_id),
	);
}

// Serialize DB junction rows to the same key format for comparison
function dbSelectionKey(
	selectedItems: any[],
	selectedComponents: any[],
): string {
	const combined = [
		...selectedItems.map((r) => ({
			type: "item",
			id: r.item_id,
			quantity: r.quantity,
			upcharge: r.upcharge_price,
			rule_id: r.rule_id,
		})),
		...selectedComponents.map((r) => ({
			type: "component",
			id: r.component_id,
			quantity: r.quantity,
			upcharge: r.upcharge_price,
			rule_id: r.rule_id,
		})),
	];
	return JSON.stringify(
		combined
			.map((s) => ({
				type: s.type,
				id: s.id,
				quantity: s.quantity,
				upcharge: s.upcharge,
				rule_id: s.rule_id,
			}))
			.sort((a, b) =>
				`${a.rule_id}:${a.type}:${a.id}`.localeCompare(
					`${b.rule_id}:${b.type}:${b.id}`,
				),
			),
	);
}

router.post("/:orderId/modify", async (req: any, res: any) => {
	setCors(res);
	try {
		if ((req as any).auth?.type !== "jwt") {
			return res.status(403).json({ error: "POS authentication required" });
		}

		const orderId = parseOrderId(req.params.orderId);
		if (!orderId) return res.status(400).json({ error: "Invalid orderId" });

		const incomingOrder: Order = req.body?.order;

		if (!incomingOrder) {
			return res.status(400).json({ error: "Missing order payload." });
		}
		if (
			!Array.isArray(incomingOrder.items) ||
			incomingOrder.items.length === 0
		) {
			return res
				.status(400)
				.json({ error: "Modified order must contain at least one item." });
		}

		const existingOrder = await getOrder(orderId, supabase);
		if (!existingOrder) {
			return res.status(404).json({ error: "Order not found" });
		}
		if (existingOrder.method_id !== 3) {
			return res
				.status(400)
				.json({ error: "Only POS orders can be modified." });
		}
		if (!(req as any).auth.locationIds.includes(existingOrder.location_id)) {
			return res
				.status(403)
				.json({ error: "Unauthorized to modify this order" });
		}

		const computedTotals = await calculateOrderTotal(
			incomingOrder,
			0.06,
			supabase,
		);
		const normalizedOrder = normalizeEditedOrder(
			orderId,
			existingOrder,
			incomingOrder,
			computedTotals,
		);

		// ── Diff computation ──────────────────────────────────────────────────────

		const incomingWithId = incomingOrder.items.filter((i) => i.order_item_id);
		const incomingWithoutId = incomingOrder.items.filter(
			(i) => !i.order_item_id,
		);
		const incomingKeptIds = new Set(
			incomingWithId.map((i) => i.order_item_id!),
		);

		// Items in existing order that aren't in the incoming list are "removed"
		const removedItems: OrderItem[] = (existingOrder.items ?? []).filter(
			(i) =>
				i.status !== "removed" &&
				i.order_item_id &&
				!incomingKeptIds.has(i.order_item_id!),
		);
		const removedIds = removedItems.map((i) => i.order_item_id!);

		// Fetch current junction rows for all kept items so we can detect changes
		const existingSelections =
			incomingWithId.length > 0
				? await fetchExistingSelections(
						incomingWithId.map((i) => i.order_item_id!),
					)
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
				// Build annotated diff item with all selections, changed ones flagged
				const existingByKey = new Map<string, any>();
				for (const s of dbSItems)
					existingByKey.set(`item:${s.rule_id}:${s.item_id}`, s);
				for (const s of dbSComps)
					existingByKey.set(`component:${s.rule_id}:${s.component_id}`, s);

				const annotatedSelections = (incomingItem.selections ?? []).map(
					(rule) => ({
						...rule,
						selections: rule.selections.map((sel) => {
							const key = `${sel.type}:${rule.rule_id}:${sel.id}`;
							return existingByKey.has(key)
								? sel
								: { ...sel, status: "added" as const };
						}),
					}),
				);

				// Mark selections that were in DB but not in incoming as "removed"
				const incomingKeys = new Set(
					(incomingItem.selections ?? []).flatMap((r) =>
						r.selections.map((s) => `${s.type}:${r.rule_id}:${s.id}`),
					),
				);
				for (const s of dbSItems) {
					const key = `item:${s.rule_id}:${s.item_id}`;
					if (!incomingKeys.has(key)) {
						const existingRule = annotatedSelections.find(
							(r) => r.rule_id === s.rule_id,
						);
						if (existingRule) {
							existingRule.selections.push({
								type: "item",
								id: s.item_id,
								quantity: s.quantity,
								upcharge: s.upcharge_price,
								name: "",
								status: "removed",
							});
						} else {
							annotatedSelections.push({
								rule_id: s.rule_id,
								selections: [
									{
										type: "item",
										id: s.item_id,
										quantity: s.quantity,
										upcharge: s.upcharge_price,
										name: "",
										status: "removed",
									},
								],
							});
						}
					}
				}
				for (const s of dbSComps) {
					const key = `component:${s.rule_id}:${s.component_id}`;
					if (!incomingKeys.has(key)) {
						const existingRule = annotatedSelections.find(
							(r) => r.rule_id === s.rule_id,
						);
						if (existingRule) {
							existingRule.selections.push({
								type: "component",
								id: s.component_id,
								quantity: s.quantity,
								upcharge: s.upcharge_price,
								name: "",
								status: "removed",
							});
						} else {
							annotatedSelections.push({
								rule_id: s.rule_id,
								selections: [
									{
										type: "component",
										id: s.component_id,
										quantity: s.quantity,
										upcharge: s.upcharge_price,
										name: "",
										status: "removed",
									},
								],
							});
						}
					}
				}

				modifiedItems.push({
					...incomingItem,
					status: "modified",
					selections: annotatedSelections,
				});
			}
		}

		// ── DB writes ─────────────────────────────────────────────────────────────

		const customerId = await getCustomer(normalizedOrder.customer.phone);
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
				updated_at: new Date().toISOString(),
			})
			.eq("order_id", orderId)
			.throwOnError();

		if (removedIds.length > 0) {
			await supabase
				.from("order_items")
				.update({ status: "removed" })
				.in("order_item_id", removedIds)
				.throwOnError();
		}

		// Insert brand-new items
		if (incomingWithoutId.length > 0) {
			await insertOrderItems(orderId, incomingWithoutId, supabase);
		}

		// For modified items: delete junction rows, re-insert (preserve order_item_id)
		for (const modItem of modifiedItems) {
			const oid = modItem.order_item_id!;
			await Promise.all([
				supabase
					.from("order_item_selected_items")
					.delete()
					.eq("order_item_id", oid)
					.throwOnError(),
				supabase
					.from("order_item_selected_components")
					.delete()
					.eq("order_item_id", oid)
					.throwOnError(),
			]);
			// Re-insert using only the non-removed selections (the real desired state)
			const cleanSelections = (modItem.selections ?? []).map((r) => ({
				...r,
				selections: r.selections.filter((s) => s.status !== "removed"),
			}));
			// Build junction rows manually (preserve order_item_id, don't insert a new order_items row)
			const selectedItems: any[] = [];
			const selectedComponents: any[] = [];
			for (const rule of cleanSelections) {
				for (const sel of rule.selections) {
					if (sel.type === "item") {
						selectedItems.push({
							order_item_id: oid,
							rule_id: rule.rule_id ?? 0,
							item_id: sel.id,
							quantity: sel.quantity,
							upcharge_price: sel.upcharge,
						});
					} else {
						selectedComponents.push({
							order_item_id: oid,
							rule_id: rule.rule_id ?? 0,
							component_id: sel.id,
							quantity: sel.quantity,
							upcharge_price: sel.upcharge,
						});
					}
				}
			}
			await Promise.all([
				selectedItems.length > 0
					? supabase
							.from("order_item_selected_items")
							.insert(selectedItems)
							.throwOnError()
					: Promise.resolve(),
				selectedComponents.length > 0
					? supabase
							.from("order_item_selected_components")
							.insert(selectedComponents)
							.throwOnError()
					: Promise.resolve(),
			]);
		}

		// ── Auto-refund if overpaid ───────────────────────────────────────────────
		const hasCardSettlement = settledCharges.some(
			(c) => c.payment_method !== "cash" && !!c.charge_id,
		);
		if (computedTotals.total < amountAlreadyPaid && hasCardSettlement) {
			await processCardRefund(
				existingOrder,
				amountAlreadyPaid - computedTotals.total,
			);
		}

		// ── Build response ────────────────────────────────────────────────────────
		const afterOrder = await getOrder(orderId, supabase);
		if (!afterOrder) throw new Error("Modified order could not be reloaded.");

		const diffItems: OrderItem[] = [
			...incomingWithoutId,
			...modifiedItems,
			...removedItems.map((i) => ({ ...i, status: "removed" as const })),
		];

		const diff: Order = {
			...afterOrder,
			items: diffItems,
		};

		return res.status(200).json({ order: afterOrder, diff });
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

router.post("/:orderId/void", async (req: any, res: any) => {
	setCors(res);
	try {
		if ((req as any).auth?.type !== "jwt") {
			return res.status(403).json({ error: "POS authentication required" });
		}

		const orderId = parseOrderId(req.params.orderId);
		if (!orderId) return res.status(400).json({ error: "Invalid orderId" });

		const existingOrder = await getOrder(orderId, supabase);
		if (!existingOrder) {
			return res.status(404).json({ error: "Order not found" });
		}
		if (!(req as any).auth.locationIds.includes(existingOrder.location_id)) {
			return res.status(403).json({ error: "Unauthorized to void this order" });
		}
		if (existingOrder.order_status === 4) {
			return res.status(400).json({ error: "Order is already cancelled" });
		}

		const settledCharges = getSettledCharges(existingOrder);
		if (settledCharges.length > 0) {
			return res.status(400).json({
				error:
					"Cannot void an order with settled payments. Issue a refund first.",
			});
		}

		await supabase
			.from("orders")
			.update({ order_status: 4 })
			.eq("order_id", orderId)
			.throwOnError();

		return res.status(200).json({ success: true });
	} catch (error: any) {
		return res.status(error.statusCode ?? 500).json({
			error: error.message ?? "Failed to void order",
		});
	}
});

router.options("/:orderId/void", (_req, res) => {
	setCors(res);
	res.status(200).end();
});

router.post("/:orderId/confirm", async (req: any, res: any) => {
	setCors(res);
	try {
		if (req.auth?.type !== "jwt") {
			return res.status(403).json({ error: "POS authentication required" });
		}

		const orderId = parseOrderId(req.params.orderId);
		if (!orderId) return res.status(400).json({ error: "Invalid orderId" });

		const existingOrder = await getOrder(orderId, supabase);
		if (!existingOrder) return res.status(404).json({ error: "Order not found" });
		if (!req.auth.locationIds.includes(existingOrder.location_id)) {
			return res.status(403).json({ error: "Unauthorized" });
		}
		if (existingOrder.order_status === ORDER_STORE_CONSTANTS.ORDER_STATUS.CANCELLED) {
			return res.status(400).json({ error: "Cannot confirm a cancelled order" });
		}
		if (existingOrder.order_status !== ORDER_STORE_CONSTANTS.ORDER_STATUS.STAGING) {
			return res.status(200).json({ success: true }); // already promoted, no-op
		}

		await updateOrder(orderId, { order_status: ORDER_STORE_CONSTANTS.ORDER_STATUS.PREPARING }, supabase);
		return res.status(200).json({ success: true });
	} catch (error: any) {
		return res.status(error.statusCode ?? 500).json({
			error: error.message ?? "Failed to confirm order",
		});
	}
});

router.options("/:orderId/confirm", (_req, res) => {
	setCors(res);
	res.status(200).end();
});

export default router;
