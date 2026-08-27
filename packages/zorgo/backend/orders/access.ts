import type { Redis } from "@upstash/redis";
import type { Access } from "../../universal/capabilities";
import { resolveAccess } from "../../universal/capabilities";
import { peekToken } from "../tokenUtils";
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
