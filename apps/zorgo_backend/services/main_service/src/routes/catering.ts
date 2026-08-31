import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import type { ActionCapability } from "@zorgo/universal";
import { authorize, getOrderComponentBreakdown } from "@zorgo/universal";
import { fetchOrder } from "@zorgo/backend/orders/fetch";
import { mintOrderToken, resolveOrderAccess } from "@zorgo/backend/orders/access";
import { attachOrderDetail } from "@zorgo/backend/orders/detail";
import { generateOrderPdf, ORDER_PDF_RECEIPT } from "@zorgo/backend";
import { redis } from "../../lib/clients";
import { franchiseOfLocation, fetchFranchise } from "../../lib/locations";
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

// The customer-facing receipt download. Deliberately ignores any `variant` a caller
// passes — this route mints no staff-side brief, ever, since a customer token must not
// be able to pull the kitchen brief with staff contact details on it.
app.get("/order/:orderId/pdf", zValidator("query", z.object({ token: z.string().min(1) })), async (c) => {
	const ip = c.req.header("x-forwarded-for") ?? "unknown";
	if (await isRateLimited("order_pdf", ip)) return c.json({ error: "Too many requests" }, 429);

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
	const franchise = franchiseId ? await fetchFranchise(franchiseId) : null;
	if (!franchise) return c.json({ error: "Franchise not found" }, 404);

	const pdf = await generateOrderPdf(order, franchise, {
		components: getOrderComponentBreakdown(order),
		sections: ORDER_PDF_RECEIPT,
	});

	return c.body(new Uint8Array(pdf), 200, {
		"Content-Type": "application/pdf",
		"Content-Disposition": `attachment; filename="order-${orderId}-receipt.pdf"`,
	});
});

/**
 * Hand the customer who just checked out a read-only link to their own order.
 *
 * The token is the `userId`-less form, which resolves to zero capabilities, so the
 * page renders but nothing on it is actionable. It is still an order's contact
 * details though, so this is not an open endpoint: minting requires the email that
 * is on the order, and only for a few minutes after it was placed. Together with
 * the IP rate limit that leaves order-id enumeration with nothing to enumerate —
 * you must already know the address to get anything back.
 *
 * Returns the bare token, not a URL: ZORGO_SITE_URL is still global (it points at
 * ztech), so the site composes its own relative /order/${orderId}?token=${token}.
 */
const LINK_WINDOW_SECONDS = 15 * 60;

app.post(
	"/order/:orderId/link",
	zValidator("json", z.object({ email: z.string().trim().email() })),
	async (c) => {
		const ip = c.req.header("x-forwarded-for") ?? "unknown";
		if (await isRateLimited("catering_order_link", ip))
			return c.json({ error: "Too many requests" }, 429);

		const orderId = Number(c.req.param("orderId"));
		if (!Number.isInteger(orderId) || orderId <= 0)
			return c.json({ error: "Invalid order" }, 400);

		const { email } = c.req.valid("json");
		const order = await fetchOrder(orderId);

		// One shape of failure for "no such order", "wrong email" and "too old", so a
		// caller can't tell an order that exists from one that doesn't.
		const placed = order?.time_placed ? new Date(order.time_placed).getTime() : 0;
		const fresh = Date.now() - placed < LINK_WINDOW_SECONDS * 1000;
		const matches =
			!!order?.customer?.email &&
			order.customer.email.trim().toLowerCase() === email.trim().toLowerCase();

		if (!order || !matches || !fresh)
			return c.json({ error: "No matching order" }, 404);

		return c.json({ token: await mintOrderToken(redis, orderId) });
	},
);

export default app;
