import type { Order, OrderItem } from "../../../universal/interfaces";
import { getComponentDisplayQuantity, getOrderComponentBreakdown } from "../../../universal/utils/cateringUtils";
import { aggergateCharges, getSuccessfulCharges } from "../../../universal/utils/priceUtils";
import { isGuestCustomer } from "../../../universal/utils/orderUtils";

// Pure translation of a Zorgo order → a Square CreateOrder body. Money is read
// straight from the settled charges — the same source Receipt/POS trust — and
// sent as fixed cents, so Square's computed order total equals what Stripe
// collected. The external payment settles against Square's own total; there is
// no reconciliation layer here.

const CURRENCY = "USD";
const money = (amount: number) => ({ amount, currency: CURRENCY });

// Same list the order page's "Portion breakdown" table shows (PortionBreakdown.tsx,
// via getOrderComponentBreakdown/getComponentDisplayQuantity), scoped to this one line
// item so a multi-item order doesn't blend two items' totals — no separate treatment
// for a chosen add-on vs. a base-recipe ingredient; an item-type add-on like "Rice
// Pilaf Tray" expands to its own recipe rows ("Rice: 2 lb 8 oz") exactly as the brief
// does. Every row is a $0 informational line: a chosen selection's upcharge is folded
// into the line item's base_price_money instead (see buildSquareOrder) since the
// breakdown has no per-row price to give it. Removals ("No X") ride along as free
// labels — Square rejects the whole order if any ad-hoc modifier omits base_price_money.
function modifiers(order: Order, item: OrderItem): Record<string, unknown>[] {
	const included = getOrderComponentBreakdown({ ...order, items: [item] })
		.filter((c) => c.quantity_servings > 0)
		.map((c) => ({
			name: `${c.name}: ${getComponentDisplayQuantity(c)}`,
			base_price_money: money(0),
		}));

	const removed = (item.components ?? [])
		.filter((c) => c.quantity_servings === 0)
		.map((c) => ({ name: c.name, base_price_money: money(0) })); // already "No X"

	return [...included, ...removed];
}

// Per-unit sum of every chosen selection's upcharge — same formula
// calculateItemPrice uses — folded into base_price_money below.
function selectionsTotal(item: OrderItem): number {
	return (item.selections ?? []).reduce(
		(sum, rs) => sum + rs.selections.reduce((s, sel) => s + (sel.upcharge ?? 0), 0),
		0,
	);
}

// A requested time that has already passed still goes out as SCHEDULED: a
// catering order confirmed late must show its real event time, not fire ASAP.
function scheduledPickupAt(order: Order): Date | null {
	if (!order.time_requested) return null;
	const d = new Date(order.time_requested);
	return isNaN(d.getTime()) ? null : d;
}

function fulfillment(order: Order) {
	const when = scheduledPickupAt(order);
	const name = [order.customer?.first_name, order.customer?.last_name].filter(Boolean).join(" ");
	return {
		type: "PICKUP",
		state: "PROPOSED", // hold-fire: Square releases the ticket at pickup_at (Phase 0)
		pickup_details: {
			recipient: {
				display_name: name || "Zorgo order",
				// Guests share one reserved phone number — sending it would be noise.
				...(order.customer && !isGuestCustomer(order.customer) && order.customer.phone
					? { phone_number: order.customer.phone }
					: {}),
				...(order.customer?.email ? { email_address: order.customer.email } : {}),
			},
			...(when
				? { schedule_type: "SCHEDULED", pickup_at: when.toISOString() }
				: { schedule_type: "ASAP" }),
			...(order.order_code ? { note: `Zorgo #${order.order_code}` } : {}),
		},
	};
}

export function buildSquareOrder(order: Order, externalLocationId: string): Record<string, unknown> {
	const lineItems = order.items
		.filter((it) => it.status !== "removed")
		.map((it) => {
			const mods = modifiers(order, it);
			return {
				name: it.name,
				quantity: String(it.quantity),
				base_price_money: money((it.price ?? 0) + selectionsTotal(it)),
				...(mods.length ? { modifiers: mods } : {}),
				...(it.comments ? { note: it.comments.slice(0, 500) } : {}),
			};
		});

	const charge = aggergateCharges(getSuccessfulCharges(order.charges));
	const serviceCharges: Record<string, unknown>[] = [];
	const add = (name: string, amount: number | undefined) => {
		if (amount && amount > 0)
			serviceCharges.push({ name, amount_money: money(amount), calculation_phase: "TOTAL_PHASE" });
	};
	add("Tax", charge.tax);
	add("Service fee", charge.service_fee);
	add("Tip", charge.tip);

	const discounts: Record<string, unknown>[] = [];
	if (charge.discount && charge.discount > 0)
		discounts.push({ name: "Discount", amount_money: money(charge.discount), scope: "ORDER" });

	return {
		location_id: externalLocationId,
		line_items: lineItems,
		...(serviceCharges.length ? { service_charges: serviceCharges } : {}),
		...(discounts.length ? { discounts } : {}),
		fulfillments: [fulfillment(order)],
		state: "OPEN",
	};
}
