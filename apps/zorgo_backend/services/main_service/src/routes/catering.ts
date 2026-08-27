import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import type { ActionCapability } from "@zorgo/universal";
import { authorize } from "@zorgo/universal";
import { fetchOrder } from "@zorgo/backend/orders/fetch";
import { resolveOrderAccess } from "@zorgo/backend/orders/access";
import { attachOrderDetail } from "@zorgo/backend/orders/detail";
import { redis } from "../../lib/clients";
import { franchiseOfLocation } from "../../lib/locations";
import { confirmOrder } from "../../lib/confirmOrder";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

const RATE_LIMIT_MAX = 10;
const RATE_LIMIT_WINDOW_SECONDS = 60;

async function isRateLimited(key: string, ip: string): Promise<boolean> {
	const rateLimitKey = `zorgo:ratelimit:${key}:${ip}`;
	const count = await redis.incr(rateLimitKey);
	if (count === 1) await redis.expire(rateLimitKey, RATE_LIMIT_WINDOW_SECONDS);
	return count > RATE_LIMIT_MAX;
}

// The only actions the token-gated order page can offer today; extend when a new one needs it.
const ORDER_PAGE_CAPABILITIES: ActionCapability[] = ["catering.confirm"];

app.post("/confirm", zValidator("json", z.object({ token: z.string().min(1) })), async (c) => {
	const ip = c.req.header("x-forwarded-for") ?? "unknown";
	if (await isRateLimited("catering_confirm", ip)) return c.json({ error: "Too many requests" }, 429);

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

// The one read a token holder can reach with no gateway-signed session at all — a customer,
// or staff whose invite was never accepted. Mirrors /confirm's shape: rate-limited by IP,
// resolved by token, never by identity lookup.
app.get("/order/:orderId", zValidator("query", z.object({ token: z.string().min(1) })), async (c) => {
	const ip = c.req.header("x-forwarded-for") ?? "unknown";
	if (await isRateLimited("order_access", ip)) return c.json({ error: "Too many requests" }, 429);

	const orderId = Number.parseInt(c.req.param("orderId"), 10);
	if (!Number.isFinite(orderId) || orderId <= 0) return c.json({ error: "Invalid orderId" }, 400);

	const { token } = c.req.valid("query");
	const resolved = await resolveOrderAccess(redis, token);
	if (!resolved || resolved.orderId !== orderId) {
		return c.json({ error: "Invalid or expired confirmation link" }, 401);
	}

	const order = await fetchOrder(orderId);
	if (!order) return c.json({ error: "Order not found" }, 404);

	const franchiseId = await franchiseOfLocation(order.location_id);
	const capabilities = ORDER_PAGE_CAPABILITIES.filter((capability) =>
		authorize(resolved.access, { capability, franchiseId, locationId: order.location_id, portal: true }),
	);

	const detailedOrder = await attachOrderDetail(order, franchiseId);
	return c.json({ order: detailedOrder, capabilities });
});

export default app;
