import "dotenv/config";
import Stripe from "stripe";
import {
	ORDER_STORE_CONSTANTS,
	CHARGE_STATUSES,
	updateOrder,
} from "@zorgo/universal";
import { supabase } from "../lib/clients.ts";
import {
	processNewOrder,
	createCharge,
	updateCharge,
	createSetupIntentForCatering,
	getStripeAccountIdForLocation,
} from "../lib/utils.ts";

// -----------------------------------------------------------------------------
// Config — override any of these with env vars. Only LOCATION_ID and CUSTOMER_ID
// are required; ITEM_ID is auto-discovered if omitted. The rest have defaults.
// -----------------------------------------------------------------------------
const LOCATION_ID = num(process.env.LOCATION_ID);
const CUSTOMER_ID = num(process.env.CUSTOMER_ID); // an existing (test) customer_id
const ITEM_ID = num(process.env.ITEM_ID); // optional; a catering item (base_items.per_person set). Auto-picked if omitted.
const QUANTITY = num(process.env.QUANTITY) ?? 20;
const METHOD_ID = num(process.env.METHOD_ID) ?? 2; // website
const TYPE_ID = num(process.env.TYPE_ID) ?? ORDER_STORE_CONSTANTS.ORDER_TYPE.TAKEOUT;
const DELIVERY_ADDRESS = process.env.DELIVERY_ADDRESS ?? "123 Main St, Chicago IL 60601";
// Event date: default to 2 days out at 6pm local.
const TIME_REQUESTED = process.env.TIME_REQUESTED ?? defaultEventDate();
// Stripe shared test payment method used to "enter a card" on the setup intent.
const TEST_PAYMENT_METHOD = process.env.TEST_PAYMENT_METHOD ?? "pm_card_visa";

function num(v) {
	if (v == null || v === "") return undefined;
	const n = Number(v);
	return Number.isFinite(n) ? n : undefined;
}
function defaultEventDate() {
	const d = new Date();
	d.setDate(d.getDate() + 2);
	d.setHours(18, 0, 0, 0);
	return d.toISOString();
}
function requireCfg(name, val) {
	if (val == null) {
		console.error(`Missing required env: ${name}. Usage: LOCATION_ID=.. CUSTOMER_ID=.. ITEM_ID=.. pnpm seed:catering`);
		process.exit(1);
	}
	return val;
}

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

async function main() {
	requireCfg("LOCATION_ID", LOCATION_ID);
	requireCfg("CUSTOMER_ID", CUSTOMER_ID);

	const item = await resolveCateringItem();

	// 1. Cart → order (STAGING). processNewOrder runs the real pricing/catering detection.
	console.log(`\n[1/4] Creating order — location ${LOCATION_ID}, ${QUANTITY}× "${item.name}" (item ${item.item_id})…`);
	const orderPayload = {
		location_id: LOCATION_ID,
		method_id: METHOD_ID,
		type_id: TYPE_ID,
		time_requested: TIME_REQUESTED,
		delivery_address: DELIVERY_ADDRESS,
		customer: { customer_id: CUSTOMER_ID },
		items: [{ item_id: item.item_id, quantity: QUANTITY, price: item.price, base_item_id: item.base_item_id, status: "active" }],
	};
	const order = await processNewOrder(orderPayload, supabase, { staging: true });
	if (!order.is_catering) {
		throw new Error(`Order ${order.order_id} was not detected as catering despite item ${item.item_id} mapping to a catering base item — check getFranchiseIdForLocation.`);
	}
	const orderId = order.order_id;
	const franchiseId = Number(order.franchise_id);
	console.log(`      → order ${orderId} (code ${order.order_code}), total ${order.total}`);

	await emitEvent("order.placed", { orderId, total: order.total ?? 0, itemCount: 1 }, order, franchiseId);

	// 2. Charge + Stripe SetupIntent (mirrors create-payment-intent for catering).
	console.log(`[2/4] Creating queued charge + Stripe setup intent…`);
	const stripeAccountId = await getStripeAccountIdForLocation(LOCATION_ID);
	const chargeId = await createCharge(orderId, {
		total: order.total ?? 0,
		subtotal: order.subtotal ?? 0,
		tax: order.tax ?? 0,
		tip: 0,
		discount: order.discount ?? 0,
		service_fee: order.service_fee,
	});
	const { setupIntent, stripeCustomerId } = await createSetupIntentForCatering(stripeAccountId, orderId, chargeId);
	await updateCharge(chargeId, { stripe_customer_id: stripeCustomerId });
	console.log(`      → charge ${chargeId}, setup intent ${setupIntent.id}`);

	// 3. Customer "enters a card" → confirm the setup intent with a test card.
	console.log(`[3/4] Confirming setup intent with ${TEST_PAYMENT_METHOD}…`);
	const confirmed = await stripe.setupIntents.confirm(
		setupIntent.id,
		{ payment_method: TEST_PAYMENT_METHOD },
		{ stripeAccount: stripeAccountId },
	);
	if (confirmed.status !== "succeeded") {
		throw new Error(`Setup intent did not succeed (status: ${confirmed.status})`);
	}
	const paymentMethodId = confirmed.payment_method;

	// 4. Mirror handleSetupIntentSucceeded: queue the charge + promote to REQUESTED.
	console.log(`[4/4] Queuing charge + promoting order to REQUESTED…`);
	await updateCharge(chargeId, {
		charge_status: CHARGE_STATUSES.PAYMENT_QUEUED,
		setup_intent_id: confirmed.id,
		stripe_payment_method_id: paymentMethodId,
	});
	await updateOrder(orderId, { order_status: ORDER_STORE_CONSTANTS.ORDER_STATUS.REQUESTED }, supabase);
	await emitEvent("order.requested", { orderId }, order, franchiseId);

	console.log(`\n✅ Order ${orderId} is now REQUESTED with a queued card. Open it in the dashboard OrderTable to test the confirm button.\n`);
	process.exit(0);
}

// Finds a real catering item for the location using the same rule as
// getCateringBaseItemIds: base_items.per_person IS NOT NULL for the franchise.
// Honors ITEM_ID if given, else auto-picks the first matching item.
async function resolveCateringItem() {
	const { data: loc, error: locErr } = await supabase
		.from("locations").select("franchise_id").eq("location_id", LOCATION_ID).single();
	if (locErr || !loc) throw new Error(`Location ${LOCATION_ID} not found: ${locErr?.message}`);
	const franchiseId = Number(loc.franchise_id);

	const { data: bases, error: baseErr } = await supabase
		.from("base_items").select("base_item_id")
		.eq("franchise_id", franchiseId).not("per_person", "is", null);
	if (baseErr) throw baseErr;
	const cateringBaseIds = (bases ?? []).map((b) => b.base_item_id);
	if (cateringBaseIds.length === 0) {
		throw new Error(`Franchise ${franchiseId} (location ${LOCATION_ID}) has no catering base items — no base_items row has per_person set.`);
	}

	if (ITEM_ID != null) {
		const { data, error } = await supabase
			.from("items").select("item_id, name, price, base_item_id").eq("item_id", ITEM_ID).single();
		if (error || !data) throw new Error(`Item ${ITEM_ID} not found: ${error?.message}`);
		if (!cateringBaseIds.includes(data.base_item_id)) {
			const { data: valid } = await supabase
				.from("items").select("item_id, name").in("base_item_id", cateringBaseIds).limit(25);
			const list = (valid ?? []).map((v) => `${v.item_id}:${v.name}`).join(", ") || "(none)";
			throw new Error(
				`Item ${ITEM_ID} ("${data.name}", base_item_id ${data.base_item_id}) is not catering for franchise ${franchiseId}.\n   Catering items you can use: ${list}`,
			);
		}
		return data;
	}

	const { data: items, error: itemErr } = await supabase
		.from("items").select("item_id, name, price, base_item_id").in("base_item_id", cateringBaseIds).limit(1);
	if (itemErr) throw itemErr;
	if (!items?.length) throw new Error(`No items map to catering base items for franchise ${franchiseId}.`);
	console.log(`      auto-picked catering item ${items[0].item_id} ("${items[0].name}")`);
	return items[0];
}

async function emitEvent(eventName, payload, order, franchiseId) {
	const { error } = await supabase.from("events").insert({
		severity: "info",
		event_name: eventName,
		source: "main_service",
		payload,
		order_id: order.order_id,
		franchise_id: Number.isFinite(franchiseId) ? franchiseId : null,
		location_id: order.location_id,
		customer_id: CUSTOMER_ID,
	});
	if (error) console.warn(`      (event ${eventName} not logged: ${error.message})`);
}

main().catch((err) => {
	console.error("\n❌ Failed:", err?.message ?? err);
	process.exit(1);
});
