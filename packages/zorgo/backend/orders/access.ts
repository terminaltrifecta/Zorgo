import type { Redis } from "@upstash/redis";
import type { Access } from "../../universal/capabilities";
import { resolveAccess } from "../../universal/capabilities";
import { generateToken, peekToken } from "../tokenUtils";
import { createBackendSupabase } from "../supabase";

const supabase = createBackendSupabase("zorgo-orders");

export const ORDER_ACCESS_TOKEN_PURPOSE = "order_access";

interface OrderAccessTokenPayload extends Record<string, unknown> {
	orderId: number;
	userId?: string;
}

/**
 * Resolves an emailed order link's token into the order it scopes and the live access of
 * whoever holds it. Never consumes the token — the link is meant to survive repeat opens.
 * A `userId`-less payload (a customer, or a staff address with no matching account) resolves
 * to an access with no capabilities: the page renders, nothing on it is actionable.
 */
export async function resolveOrderAccess(
	redis: Redis,
	token: string,
): Promise<{ orderId: number; access: Access } | null> {
	const payload = await peekToken<OrderAccessTokenPayload>(redis, token, ORDER_ACCESS_TOKEN_PURPOSE);
	if (!payload) return null;

	const access: Access = payload.userId
		? { ...(await resolveAccess(supabase, payload.userId)), type: "dashboard", userId: payload.userId }
		: { franchises: {}, franchiseIds: [], locationIds: [] };

	return { orderId: payload.orderId, access };
}

/** Order links outlive the order: a customer checking status weeks later still works. */
export const ORDER_ACCESS_TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60;

/**
 * Mint an order-access token.
 *
 * Called without `userId` this is the *customer* form — the payload carries only
 * `orderId`, which `resolveOrderAccess` above resolves to an access with no
 * capabilities, so the order page renders read-only. That is exactly what a
 * customer landing on /order/[orderId] straight after checkout should get; no
 * new token type or purpose is needed for it.
 *
 * Deliberately returns the bare token and not a URL. `buildOrderUrl` composes
 * against the global ZORGO_SITE_URL, which is not per-franchise yet — a site
 * building its own relative /order/${id}?token=${token} is correct today and
 * stays correct after the cutover.
 */
export async function mintOrderToken(
	redis: Redis,
	orderId: number,
	userId?: string,
): Promise<string> {
	return generateToken(
		redis,
		ORDER_ACCESS_TOKEN_PURPOSE,
		{ orderId, ...(userId && { userId }) },
		ORDER_ACCESS_TOKEN_TTL_SECONDS,
	);
}
