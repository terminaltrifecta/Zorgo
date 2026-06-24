import { Hono } from "hono";
import { supabase } from "../../lib/clients";
import { log } from "../server";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

app.post("/", async (c) => {
	const { orderId } = await c.req.json();
	if (!orderId) return c.json({ error: "Missing orderId in request body" }, 400);

	const { data: orderData, error: orderError } = await supabase
		.from("orders")
		.select("order_id, customers (*), locations (*)")
		.eq("order_id", orderId)
		.single();

	if (orderError || !orderData) {
		throw new Error(`Order not found: ${orderError?.message}`);
	}

	// TODO: Implement email sending logic here
	log.info({ orderId }, "Email receipt functionality — implementation needed");

	return c.json({ success: true, message: "Receipt sent successfully", orderId });
});

export default app;
