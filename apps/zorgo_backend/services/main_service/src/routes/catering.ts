import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { getFranchiseForLocation, ORDER_STORE_CONSTANTS } from "@zorgo/universal";
import { fetchOrder } from "@zorgo/backend/orders/fetch";
import { supabase, redis, resend } from "../../lib/clients";
import { chargeCateringOrder } from "../../lib/cateringCharge";
import { consumeToken } from "@zorgo/backend/tokenUtils";
import { sendCateringConfirmedEmail } from "@zorgo/backend";
import { log, event as backendEvent } from "../server";
import { order as orderEvents } from "@zorgo/backend/log";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

const CATERING_CONFIRM_PURPOSE = "catering_confirm";
const RATE_LIMIT_MAX = 10;
const RATE_LIMIT_WINDOW_SECONDS = 60;

async function isRateLimited(ip: string): Promise<boolean> {
	const key = `zorgo:ratelimit:catering_confirm:${ip}`;
	const count = await redis.incr(key);
	if (count === 1) await redis.expire(key, RATE_LIMIT_WINDOW_SECONDS);
	return count > RATE_LIMIT_MAX;
}

app.post("/confirm", zValidator("json", z.object({ token: z.string().min(1) })), async (c) => {
	const ip = c.req.header("x-forwarded-for") ?? "unknown";
	if (await isRateLimited(ip)) return c.json({ error: "Too many requests" }, 429);

	const { token } = c.req.valid("json");

	const payload = await consumeToken<{ orderId: number }>(redis, token, CATERING_CONFIRM_PURPOSE);
	if (!payload) return c.json({ error: "Invalid or expired confirmation link" }, 401);

	const order = await fetchOrder(payload.orderId);
	if (!order) return c.json({ error: "The provided order is invalid or does not exist." }, 401);

	if (
		order.order_status === ORDER_STORE_CONSTANTS.ORDER_STATUS.CANCELLED ||
		order.order_status === ORDER_STORE_CONSTANTS.ORDER_STATUS.COMPLETED
	) {
		return c.json({ error: "Cannot confirm a cancelled or completed order" }, 400);
	}

	if (order.order_status !== ORDER_STORE_CONSTANTS.ORDER_STATUS.REQUESTED) {
		return c.json({ success: true });
	}

	const franchise = await getFranchiseForLocation(order.location_id, supabase);
	if (!franchise) return c.json({ error: "Franchise not found" }, 400);

	const { paymentIntentId } = await chargeCateringOrder(order, franchise.franchise_id);
	backendEvent.info(orderEvents.catering.confirmed, {
		orderId: order.order_id,
		franchiseId: franchise.franchise_id,
		locationId: order.location_id,
		via: "email_link",
	});

	sendCateringConfirmedEmail(order, franchise.franchise_id, { supabase, resend })
		.then((recipient) => {
			if (recipient) backendEvent.info(orderEvents.confirmation_email_sent, { orderId: order.order_id, recipient });
		})
		.catch((err) => log.error(err, "[sendCateringConfirmedEmail]"));

	return c.json({ success: true, paymentIntentId });
});

export default app;
