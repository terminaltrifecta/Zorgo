// Creates a "temporary" order in the database before an order is charged.
// For POS orders: visible immediately after this call.
// For kiosk & website orders: visible after the charge is fulfilled (webhook).

import { Hono } from "hono";
import { processNewOrder } from "../../lib/utils";
import { Order, Charge, Platforms, ORDER_STORE_CONSTANTS } from "@zorgo/universal";
import { orderIntakeBlockReason } from "@zorgo/universal/utils/locationOrderingAvailability";
import { supabase } from "../../lib/clients";
import { trackServerInteraction } from "@zorgo/backend";
import { updateCustomerBehaviorTraits } from "@zorgo/backend/messaging";
import { fetchLiveLocation, franchiseOfLocation } from "../../lib/locations";
import { linkAnonToCustomer } from "../../lib/utils";
import { log, event } from "../server";
import { order } from "@zorgo/backend/log";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

app.post("/", async (c) => {
	const {
		order: orderPayload,
		anonymous_id,
		franchise_id,
		diagnosticContext,
	}: {
		order: Order;
		anonymous_id?: string;
		franchise_id?: string;
		diagnosticContext?: {
			diagnostic_run_id?: string;
			diagnostic_command_id?: string;
			device_id?: string | number;
		};
	} = await c.req.json();

	if (!orderPayload) return c.json({ error: "Missing order in request body" }, 400);
	if (!orderPayload.location_id) return c.json({ error: "Missing location_id in order" }, 400);
	if (!orderPayload.items || orderPayload.items.length === 0) return c.json({ error: "Order must contain items" }, 400);

	const auth = c.get("auth");
	const isPos =
		auth?.platform === Platforms.Pos &&
		orderPayload.method_id === ORDER_STORE_CONSTANTS.POS_METHOD_ID;

	// Staff ring up walk-ins and phone orders regardless; the switches only gate
	// customer-facing channels. Checked here because a client's copy of the
	// location can be hours old.
	if (!isPos) {
		const location = await fetchLiveLocation(Number(orderPayload.location_id));
		if (!location) return c.json({ error: "Location not found" }, 404);
		const blocked = orderIntakeBlockReason(location, orderPayload.type_id);
		if (blocked) return c.json({ error: blocked }, 409);
	}

	const processedOrder = await processNewOrder(orderPayload, supabase, { staging: true });

	const customerId = String(processedOrder.customer.customer_id);
	const orderId = processedOrder.order_id;

	updateCustomerBehaviorTraits(
		supabase,
		orderPayload.location_id,
		Number(processedOrder.customer.customer_id),
		new Date(processedOrder.time_placed),
		processedOrder.subtotal,
	).catch((err) => {
		log.error(err, "[UPDATE_CUSTOMER_BEHAVIOR_TRAITS] Error");
	});

	if (anonymous_id) {
		linkAnonToCustomer({
			client: supabase,
			anonId: anonymous_id,
			customerId: Number(customerId),
			locationId: Number(orderPayload.location_id),
		}).catch((err) => {
			log.error(err, "[LINK_ANON_TO_CUSTOMER] Error");
		});
	}

	trackServerInteraction(
		supabase,
		"order_placed",
		"website",
		{
			order_id: orderId,
			customer_id: customerId,
			anonymous_id: anonymous_id || undefined,
		},
		{
			anonymous_id: anonymous_id || undefined,
			customer_id: customerId,
			franchise_id: franchise_id || undefined,
			location_id: orderPayload.location_id || undefined,
		},
	);

	const franchiseId = franchise_id
		? Number(franchise_id)
		: await franchiseOfLocation(Number(orderPayload.location_id));

	event.context({
		franchise_id: franchiseId ?? null,
		location_id: orderPayload.location_id ?? null,
	});

	if (franchiseId) {
		event.info(order.placed, {
			orderId,
			franchiseId,
			locationId: Number(orderPayload.location_id),
			total: processedOrder.total ?? 0,
			itemCount: orderPayload.items.length,
		});
	} else {
		log.warn({ orderId }, "[create-order] No franchise for location; order.placed not logged");
	}

	const orderCharge: Charge = {
		order_id: orderId,
		total: processedOrder.total ?? 0,
		subtotal: processedOrder.subtotal ?? 0,
		tax: processedOrder.tax ?? 0,
		service_fee: processedOrder.service_fee,
		discount: processedOrder.discount,
	};

	return c.json({
		orderId,
		isCatering: processedOrder.is_catering,
		charge: orderCharge,
	});
});

export default app;
