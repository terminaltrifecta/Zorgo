import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { fetchOrder } from "@zorgo/backend/orders/fetch";
import { resolveOrderAccess } from "@zorgo/backend/orders/access";
import { redis } from "../../lib/clients";
import { confirmOrder } from "../../lib/confirmOrder";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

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

	// Peeked, not consumed — the same link is opened by the first manager to see it and
	// every one after, so it must resolve identically every time.
	const resolved = await resolveOrderAccess(redis, token);
	if (!resolved) return c.json({ error: "Invalid or expired confirmation link" }, 401);

	const order = await fetchOrder(resolved.orderId);
	if (!order) return c.json({ error: "The provided order is invalid or does not exist." }, 401);

	const result = await confirmOrder(order, resolved.access);
	return c.json(result.body, result.status);
});

export default app;
