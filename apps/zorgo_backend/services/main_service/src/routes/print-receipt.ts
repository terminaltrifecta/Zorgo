import { Hono } from "hono";
import { supabase } from "../../lib/clients";
import { log } from "../server";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

app.post("/", async (c) => {
	const { locationId, orderId, is_supplier_order } = await c.req.json() as {
		locationId?: number | string;
		orderId?: number | string;
		is_supplier_order?: boolean;
	};

	if (!locationId || !orderId) {
		return c.json({ error: "locationId and orderId are required in the request body" }, 400);
	}

	const { data: orderRecord, error: orderError } = await supabase
		.schema("staging")
		.from(is_supplier_order ? "supplier_orders" : "orders")
		.select(is_supplier_order ? "id, location_id" : "order_id, location_id")
		.eq(is_supplier_order ? "id" : "order_id", orderId)
		.eq("location_id", locationId)
		.maybeSingle();

	if (orderError) throw orderError;

	if (!orderRecord) {
		return c.json({
			error: `${is_supplier_order ? "Supplier order" : "Order"} ${orderId} not found for location ${locationId}`,
		}, 404);
	}

	const { data: printInsert, error: printInsertError } = await supabase
		.schema("staging")
		.from("print_requests")
		.insert([{
			location_id: Number(locationId),
			order_id: Number(orderId),
			status: "pending",
			is_supplier_order: !!is_supplier_order,
		}])
		.select("id, created_at")
		.single();

	if (printInsertError) throw printInsertError;

	try {
		const channel = supabase.channel(`print-${locationId}`);
		await channel.subscribe();
		await channel.send({
			type: "broadcast",
			event: "print-request",
			payload: { printRequestId: printInsert.id, locationId, orderId, is_supplier_order: !!is_supplier_order },
		});
		await channel.unsubscribe();
	} catch (broadcastError) {
		log.warn({ broadcastError }, "[print-receipt] broadcast failed");
	}

	return c.json({
		message: "Print request queued successfully",
		printRequest: printInsert,
		is_supplier_order: !!is_supplier_order,
	});
});

export default app;
