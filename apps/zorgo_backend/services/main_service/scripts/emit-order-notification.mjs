/**
 * Seeds a fixed catering order on the branch project and emits one real notification
 * event through `emit()`, so agent_service's orderNotifications skill picks it up off
 * pg-boss and actually sends.
 *
 *   pnpm emit:notification              # order.catering.requested (staff fan-out + customer)
 *   pnpm emit:notification confirmed    # order.catering.confirmed
 *   pnpm emit:notification completed    # order.completed (customer receipt)
 *
 * Unlike seed-catering-order.mjs this skips Stripe and the pricing engine — it writes the
 * rows getOrder() reads and fires the event, which is the whole path under test.
 *
 * ponytail: the menu/customer fixture uses fixed 9xxx ids and is upserted; only the order
 * id rotates. Delete the 9xxxx orders when they get noisy.
 */
import "dotenv/config";
import { order as orderEvents, ORDER_STORE_CONSTANTS, CHARGE_STATUSES } from "@zorgo/universal";
import { createBackendLog } from "@zorgo/backend/log";
import { startBoss, stopBoss } from "@zorgo/backend/messaging";
import { supabase } from "../lib/clients.ts";

const FRANCHISE_ID = 9001;
const LOCATION_ID = 9101;
// The menu/customer fixture is fixed and upserted; the order is not. emitAgentEvent
// debounces on `eventName:orderId` for an hour, so reusing an order id would silently
// drop every re-run. Pass ORDER_ID=… to aim at a specific one.
const ORDER_ID = Number(process.env.ORDER_ID ?? 90000 + (Date.now() % 9000));
const IDS = { category: 9301, baseItem: 9401, item: 9501, customer: 9601, order: ORDER_ID, orderItem: ORDER_ID };
const CUSTOMER_EMAIL = process.env.SEED_CUSTOMER_EMAIL ?? "kcjayd+customer@gmail.com";

const which = process.argv[2] ?? "requested";
const descriptor = {
	requested: orderEvents.catering.requested,
	confirmed: orderEvents.catering.confirmed,
	completed: orderEvents.completed,
}[which];
if (!descriptor) {
	console.error(`unknown event "${which}" — use requested | confirmed | completed`);
	process.exit(1);
}

async function upsert(table, row, conflict) {
	const { error } = await supabase.from(table).upsert(row, { onConflict: conflict });
	if (error) throw new Error(`${table}: ${error.message}`);
}

console.log(`[1/2] Seeding order ${IDS.order} — franchise ${FRANCHISE_ID}, location ${LOCATION_ID}…`);

await upsert("categories", { category_id: IDS.category, franchise_id: FRANCHISE_ID, name: "Catering Trays", is_catering: true }, "category_id");
await upsert("base_items", { base_item_id: IDS.baseItem, franchise_id: FRANCHISE_ID, name: "Taco Bar", category_id: IDS.category, per_person: 1 }, "base_item_id");
await upsert("items", { item_id: IDS.item, base_item_id: IDS.baseItem, name: "Taco Bar (per person)", price: 1400 }, "item_id");
await upsert("customers", { customer_id: IDS.customer, first_name: "Test", last_name: "Customer", email: CUSTOMER_EMAIL, phone_number: 15555550123 }, "customer_id");

const eventDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
await upsert("orders", {
	order_id: IDS.order,
	order_code: "TEST01",
	customer_id: IDS.customer,
	location_id: LOCATION_ID,
	// Catering customers get their receipt from the confirm flow, so the skill skips
	// order.completed when is_catering — a receipt test needs an ordinary order.
	is_catering: which !== "completed",
	order_status:
		which === "completed"
			? ORDER_STORE_CONSTANTS.ORDER_STATUS.COMPLETED
			: which === "confirmed"
				? ORDER_STORE_CONSTANTS.ORDER_STATUS.CONFIRMED
				: ORDER_STORE_CONSTANTS.ORDER_STATUS.REQUESTED,
	time_placed: new Date().toISOString(),
	time_requested: eventDate.toISOString(),
	subtotal: 28000,
	tax: 2450,
	total: 30450,
	delivery_address: "123 Main St, Chicago IL 60601",
	order_method: 2,
}, "order_id");
// `status` is NULL for a live line — the check constraint only allows NULL or 'removed'.
await upsert("order_items", { order_item_id: IDS.orderItem, order_id: IDS.order, item_id: IDS.item, quantity: 20, price_at_order: 1400 }, "order_item_id");

// order.completed is the customer-receipt path, which reads a successful charge.
if (which === "completed") {
	await upsert("charges", { id: IDS.order, order_id: IDS.order, total: 30450, subtotal: 28000, tax: 2450, charge_status: CHARGE_STATUSES.SUCCESS }, "id");
}

console.log(`[2/2] Emitting ${descriptor.name}…`);
await startBoss();

const event = createBackendLog("main_service");
event.info(descriptor, { orderId: IDS.order, franchiseId: FRANCHISE_ID, locationId: LOCATION_ID });

// emit() enqueues on a floating promise by design; give it a beat before closing the pool.
await new Promise((r) => setTimeout(r, 2000));
await stopBoss();

console.log(`\n✅ Emitted ${descriptor.name} for order ${IDS.order}. Watch the [agent] logs in ./scripts/dev-backend.sh.\n`);
process.exit(0);
