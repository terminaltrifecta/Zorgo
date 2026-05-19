import express from "express";
import {
	Order,
	OrderItem,
	getOrder,
	resolveCustomerId,
	insertOrderItems,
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
		if (!Array.isArray(incomingOrder.items) || incomingOrder.items.length === 0) {
			return res.status(400).json({ error: "Modified order must contain at least one item." });
		}

		const existingOrder = await getOrder(orderId, supabase);
		if (!existingOrder) {
			return res.status(404).json({ error: "Order not found" });
		}
		if (existingOrder.method_id !== 3) {
			return res.status(400).json({ error: "Only POS orders can be modified." });
		}
		if (!(req as any).auth.locationIds.includes(existingOrder.location_id)) {
			return res.status(403).json({ error: "Unauthorized to modify this order" });
		}

		const computedTotals = await calculateOrderTotal(incomingOrder, 0.06, supabase);
		const normalizedOrder = normalizeEditedOrder(orderId, existingOrder, incomingOrder, computedTotals);

		// ── Diff computation ──────────────────────────────────────────────────────

		const incomingWithId = incomingOrder.items.filter((i) => i.order_item_id);
		const incomingWithoutId = incomingOrder.items.filter((i) => !i.order_item_id);
		const incomingKeptIds = new Set(incomingWithId.map((i) => i.order_item_id!));

		// Items in existing order that aren't in the incoming list are "removed"
		const removedItems: OrderItem[] = (existingOrder.items ?? []).filter(
			(i) => i.status !== "removed" && i.order_item_id && !incomingKeptIds.has(i.order_item_id!),
		);
		const removedIds = removedItems.map((i) => i.order_item_id!);

		// Fetch current junction rows for all kept items so we can detect changes
		const existingSelections = incomingWithId.length > 0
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
				// Build annotated diff item with all selections, changed ones flagged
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

				// Mark selections that were in DB but not in incoming as "removed"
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

		// ── DB writes ─────────────────────────────────────────────────────────────

		const customerId = await resolveCustomerId(normalizedOrder, supabase);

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
			await supabase.from("order_items").update({ status: "removed" })
				.in("order_item_id", removedIds).throwOnError();
		}

		// Insert brand-new items
		if (incomingWithoutId.length > 0) {
			await insertOrderItems(orderId, incomingWithoutId, supabase);
		}

		// For modified items: delete junction rows, re-insert (preserve order_item_id)
		for (const modItem of modifiedItems) {
			const oid = modItem.order_item_id!;
			await Promise.all([
				supabase.from("order_item_selected_items").delete().eq("order_item_id", oid).throwOnError(),
				supabase.from("order_item_selected_components").delete().eq("order_item_id", oid).throwOnError(),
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

		// ── Auto-refund if overpaid ───────────────────────────────────────────────
		const hasCardSettlement = settledCharges.some(
			(c) => c.payment_method !== "cash" && !!c.charge_id,
		);
		if (computedTotals.total < amountAlreadyPaid && hasCardSettlement) {
			await processCardRefund(existingOrder, amountAlreadyPaid - computedTotals.total);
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

export default router;
