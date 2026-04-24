import { z } from "zod";
import { set, isAfter, addDays } from "date-fns";
import { createBackendSupabase } from "../../supabase";
import type { CustomerBehaviorTraits } from "../strategies/types";

const supabase = createBackendSupabase("zorgo-backend-messaging");

/**
 * Row shape for `public.customer_behavior_traits`. This table is maintained
 * by the `orders_refresh_behavior_traits` trigger, so fanout and executor
 * read it directly without scanning `orders` at request time.
 */
const CustomerBehaviorTraitsRowSchema = z.object({
	franchise_id: z.number().int(),
	customer_id: z.number().int(),
	order_count: z.number().int(),
	last_order_at: z.string().nullable(),
	avg_order_value_cents: z.number(),
	avg_days_between_orders: z.coerce.number().nullable(),
	past_order_timestamps: z.array(z.string()).nullable(),
	favorite_location_id: z.number().int().nullable(),
	lunch_vs_dinner_bias: z.enum(["lunch", "dinner", "mixed", "unknown"]),
});

function emptyTraits(
	franchiseId: number,
	customerId: number,
): CustomerBehaviorTraits {
	return {
		customerId,
		franchiseId,
		orderCount: 0,
		lastOrderAt: null,
		avgOrderValueCents: 0,
		daysSinceLastOrder: null,
		avgDaysBetweenOrders: null,
		pastOrderTimestamps: [],
		favoriteLocationId: null,
		lunchVsDinnerBias: "unknown",
	};
}

/**
 * Reads the cached behavior traits row for one customer, computing the
 * time-relative `daysSinceLastOrder` at read time. Never throws — returns
 * a zero-value traits object when the row is missing or malformed.
 */
export async function loadCustomerBehaviorTraits(params: {
	franchiseId: number;
	customerId: number;
}): Promise<CustomerBehaviorTraits> {
	const { franchiseId, customerId } = params;

	const { data, error } = await supabase
		.from("customer_behavior_traits")
		.select(
			"franchise_id, customer_id, order_count, last_order_at, avg_order_value_cents, avg_days_between_orders, past_order_timestamps, favorite_location_id, lunch_vs_dinner_bias",
		)
		.eq("franchise_id", franchiseId)
		.eq("customer_id", customerId)
		.maybeSingle();

	if (error || !data) return emptyTraits(franchiseId, customerId);

	const parsed = CustomerBehaviorTraitsRowSchema.safeParse(data);
	if (!parsed.success) {
		console.warn(
			"[BEHAVIOR_TRAITS] Row failed schema validation:",
			parsed.error.issues,
		);
		return emptyTraits(franchiseId, customerId);
	}

	const row = parsed.data;
	const lastOrderAt = row.last_order_at ? new Date(row.last_order_at) : null;
	const daysSinceLastOrder = lastOrderAt
		? Math.max(
				0,
				Math.floor(
					(Date.now() - lastOrderAt.getTime()) / (1000 * 60 * 60 * 24),
				),
			)
		: null;

	return {
		customerId: row.customer_id,
		franchiseId: row.franchise_id,
		orderCount: row.order_count,
		lastOrderAt,
		avgOrderValueCents: row.avg_order_value_cents,
		daysSinceLastOrder,
		avgDaysBetweenOrders: row.avg_days_between_orders,
		pastOrderTimestamps: (row.past_order_timestamps ?? []).map(
			(t) => new Date(t),
		),
		favoriteLocationId: row.favorite_location_id,
		lunchVsDinnerBias: row.lunch_vs_dinner_bias,
	};
}

/**
 * Picks a send time by sampling one of the customer's past order
 * timestamps (time-of-day only) and projecting it onto an upcoming
 * day. Frequent order hours naturally become more likely.
 *
 * Falls back to `defaultFallback` when there is no history.
 */
export function sampleSendTimeFromHistory(params: {
	now: Date;
	timestamps: Date[];
	defaultFallback: Date;
}): Date {
	const { now, timestamps, defaultFallback } = params;

	if (!timestamps.length) return defaultFallback;

	const picked = timestamps[Math.floor(Math.random() * timestamps.length)];

	let candidate = set(now, {
		hours: picked.getUTCHours(),
		minutes: picked.getUTCMinutes(),
	});

	if (!isAfter(candidate, now)) {
		candidate = addDays(candidate, 1);
	}

	return candidate;
}
