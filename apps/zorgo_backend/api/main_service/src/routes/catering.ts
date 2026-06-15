import express from "express";
import { z } from "zod";
import {
	getFranchiseForLocation,
	getOrder,
	ORDER_STORE_CONSTANTS,
} from "@zorgo/universal";
import { supabase, redis, resend } from "../../lib/clients";
import { chargeCateringOrder } from "../../lib/cateringCharge";
import { consumeToken } from "@zorgo/backend/tokenUtils";
import { sendCateringConfirmedEmail } from "@zorgo/backend";

const router = express.Router();

const CATERING_CONFIRM_PURPOSE = "catering_confirm";
const RATE_LIMIT_MAX = 10;
const RATE_LIMIT_WINDOW_SECONDS = 60;

async function isRateLimited(ip: string): Promise<boolean> {
	const key = `zorgo:ratelimit:catering_confirm:${ip}`;
	const count = await redis.incr(key);
	if (count === 1) await redis.expire(key, RATE_LIMIT_WINDOW_SECONDS);
	return count > RATE_LIMIT_MAX;
}

router.post("/confirm", async (req, res) => {
	const ip = req.ip ?? "unknown";
	if (await isRateLimited(ip)) {
		res.status(429).json({ error: "Too many requests" });
		return;
	}

	const { token } = z.object({ token: z.string().min(1) }).parse(req.body);

	const payload = await consumeToken<{ orderId: number }>(
		redis,
		token,
		CATERING_CONFIRM_PURPOSE,
	);
	if (!payload) {
		res.status(401).json({ error: "Invalid or expired confirmation link" });
		return;
	}

	const order = await getOrder(payload.orderId, supabase);

	if (!order) {
		res
			.status(401)
			.json({ error: "The provided order is invalid or does not exist." });
		return;
	}

	if (
		order.order_status === ORDER_STORE_CONSTANTS.ORDER_STATUS.CANCELLED ||
		order.order_status === ORDER_STORE_CONSTANTS.ORDER_STATUS.COMPLETED
	) {
		res
			.status(400)
			.json({ error: "Cannot confirm a cancelled or completed order" });
		return;
	}

	if (order.order_status !== ORDER_STORE_CONSTANTS.ORDER_STATUS.STAGING) {
		res.status(200).json({ success: true });
		return;
	}

	const franchise = await getFranchiseForLocation(order.location_id, supabase);

	if (!franchise) {
		res.status(400).json({ error: "Franchise not found" });
		return;
	}

	const { paymentIntentId } = await chargeCateringOrder(
		order,
		franchise.franchise_id,
	);

	sendCateringConfirmedEmail(order, franchise.franchise_id, {
		supabase,
		resend,
		fromAddress: process.env.CATERING_FROM_EMAIL!,
	}).catch(err => console.error("[sendCateringConfirmedEmail]", err.message));

	res.json({ success: true, paymentIntentId });
});

export default router;
