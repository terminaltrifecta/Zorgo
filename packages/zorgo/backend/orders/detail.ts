import type { DetailedOrder, Order } from "../../universal/interfaces";
import type { EventRow } from "../../universal/log";
import type { UserGrant } from "../../universal/capabilities";
import { createBackendSupabase } from "../supabase";

const supabase = createBackendSupabase("zorgo-orders");

/**
 * The order plus its full event history and a `userId → display name` join for whichever
 * events carry one — shared by the session-gated and token-gated order-detail reads so
 * "approved by" is a person, not a UUID, on either path.
 */
export async function attachOrderDetail(order: Order, franchiseId: number | null): Promise<DetailedOrder> {
	const { data } = await supabase
		.from("events")
		.select("*")
		.eq("order_id", order.order_id)
		.order("created_at", { ascending: true });

	const events = (data ?? []) as EventRow[];
	const actorNames = await resolveActorNames(events, franchiseId);

	return { ...order, events, ...(actorNames && { actorNames }) };
}

async function resolveActorNames(
	events: EventRow[],
	franchiseId: number | null,
): Promise<Record<string, string> | undefined> {
	const userIds = new Set<string>();
	for (const event of events) {
		const userId = event.payload?.userId;
		if (typeof userId === "string") userIds.add(userId);
	}
	if (!userIds.size || franchiseId == null) return undefined;

	const { data } = await supabase.rpc("list_grants", { p_franchise_id: franchiseId });
	const names: Record<string, string> = {};
	for (const grant of (data ?? []) as UserGrant[]) {
		if (userIds.has(grant.user_id)) names[grant.user_id] = grant.name ?? grant.email ?? grant.user_id;
	}
	return names;
}
