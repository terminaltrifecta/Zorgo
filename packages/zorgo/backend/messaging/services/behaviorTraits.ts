import { z } from "zod";
import { getBackendPostgresPool } from "../../postgresPool";
import { createBackendSupabase } from "../../supabase";
import { getFranchiseIdForLocation } from "./marketingConsent";
import { SupabaseClient } from "@supabase/supabase-js";

const supabase = createBackendSupabase("zorgo-backend-messaging");

const EMPTY_HISTOGRAM = Array.from({ length: 168 }, () => 0);

const TraitsRowSchema = z.object({
	franchise_id: z.number().int(),
	customer_id: z.number().int(),
	order_count: z.number().int(),
	last_order_at: z.string().nullable(),
	avg_order_value_cents: z.coerce.number(),
	order_hour_histogram: z.array(z.number().int()).length(168),
	total_observations: z.number().int(),
});

export type CustomerBehaviorTraits = {
	customerId: number;
	franchiseId: number;
	orderCount: number;
	lastOrderAt: Date | null;
	avgOrderValueCents: number;
	daysSinceLastOrder: number | null;
	orderHourHistogram: number[];
	totalObservations: number;
};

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
		orderHourHistogram: [...EMPTY_HISTOGRAM],
		totalObservations: 0,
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
			"franchise_id, customer_id, order_count, last_order_at, avg_order_value_cents, order_hour_histogram, total_observations",
		)
		.eq("franchise_id", franchiseId)
		.eq("customer_id", customerId)
		.maybeSingle();

	if (error || !data) return emptyTraits(franchiseId, customerId);

	const parsed = TraitsRowSchema.safeParse(data);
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
		orderHourHistogram: row.order_hour_histogram,
		totalObservations: row.total_observations,
	};
}

/**
 * Inverse-CDF sample over the weekly order histogram. Each bucket
 * represents (day_of_week * 24 + hour_of_day), with an additional
 * uniform minute jitter applied inside the sampled hour.
 *
 * Returns `defaultFallback` when there is no usable history.
 */
export function sampleSendTimeFromHistory(params: {
	now: Date;
	histogram: number[];
	totalObservations: number;
	defaultFallback: Date;
}): Date {
	const { now, histogram, totalObservations, defaultFallback } = params;

	if (totalObservations <= 0 || histogram.length !== 168) {
		return defaultFallback;
	}

	const draw = Math.floor(Math.random() * totalObservations);
	let cumulative = 0;
	let bucketIndex = -1;

	for (let i = 0; i < histogram.length; i++) {
		cumulative += histogram[i] ?? 0;
		if (cumulative > draw) {
			bucketIndex = i;
			break;
		}
	}

	if (bucketIndex < 0) return defaultFallback;

	const dow = Math.floor(bucketIndex / 24);
	const hour = bucketIndex % 24;
	const minute = Math.floor(Math.random() * 60);

	const candidate = new Date(now);
	const daysAhead = (dow - candidate.getDay() + 7) % 7;

	candidate.setSeconds(0, 0);
	candidate.setMinutes(minute);
	candidate.setHours(hour);
	candidate.setDate(candidate.getDate() + daysAhead);

	if (candidate.getTime() <= now.getTime()) {
		candidate.setDate(candidate.getDate() + 7);
	}

	return candidate;
}

/** 0..167, aligned with `sampleSendTimeFromHistory` bucketing: dow 0-6, hour 0-23, UTC. */
function orderPlacedToHistogramBucket(timePlaced: Date): number {
	const dow = timePlaced.getUTCDay();
	const hour = timePlaced.getUTCHours();
	return dow * 24 + hour;
}

type DbTraitsRow = {
	order_count: string | number;
	last_order_at: string | null;
	avg_order_value_cents: string | number;
	order_hour_histogram: number[] | null;
	total_observations: string | number;
};

function toNum(v: string | number): number {
	return typeof v === "string" ? Number(v) : v;
}

/**
 * After a new `orders` row is inserted, updates `customer_behavior_traits` for
 * that customer
 */
export async function updateCustomerBehaviorTraits(
	supabaseClient: SupabaseClient,
	locationId: number,
	customerId: number,
	timePlaced: Date,
	subtotalCents?: number,
): Promise<void> {
	
	// manually guards against null database values
	if (!subtotalCents) {
		console.error(
			"[BEHAVIOR_TRAITS] cannot update customer behavior traits without a subtotal",
			{ locationId, customerId, timePlaced },
		);
		return;
	
	}

	const franchiseId = await getFranchiseIdForLocation({
		locationId,
		supabaseClient,
	});
	if (franchiseId == null) {
		return;
	}

	const pool = getBackendPostgresPool();
	const client = await pool.connect();
	try {
		await client.query("BEGIN");
		// Serialize trait updates for this (franchise, customer) to match trigger-era behavior.
		await client.query("SELECT pg_advisory_xact_lock($1, $2)", [
			franchiseId,
			customerId,
		]);

		const sel = await client.query<DbTraitsRow>(
			`SELECT order_count, last_order_at, avg_order_value_cents, order_hour_histogram, total_observations
       FROM public.customer_behavior_traits
       WHERE franchise_id = $1 AND customer_id = $2
       FOR UPDATE`,
			[franchiseId, customerId],
		);

		const bucket = orderPlacedToHistogramBucket(timePlaced);

		if (sel.rows.length === 0) {
			const vHist = Array.from({ length: 168 }, () => 0);
			vHist[bucket] = 1;
			await client.query(
				`INSERT INTO public.customer_behavior_traits (
           franchise_id, customer_id, order_count, last_order_at,
           avg_order_value_cents, order_hour_histogram, total_observations, updated_at
         ) VALUES ($1, $2, 1, $3, $4, $5::int[], 1, now())`,
				[franchiseId, customerId, timePlaced, subtotalCents, vHist],
			);
		} else {
			const r = sel.rows[0]!;
			const orderCount = toNum(r.order_count) + 1;
			const oldAvg = toNum(r.avg_order_value_cents);
			const delta = subtotalCents - oldAvg;
			const newMean = oldAvg + delta / orderCount;
			const prevLast = r.last_order_at ? new Date(r.last_order_at) : timePlaced;
			const newLast =
				prevLast.getTime() >= timePlaced.getTime() ? prevLast : timePlaced;

			const rawHist = r.order_hour_histogram ?? [];
			const hist = Array.from({ length: 168 }, (_, i) => rawHist[i] ?? 0);
			hist[bucket] = (hist[bucket] ?? 0) + 1;

			const totObs = toNum(r.total_observations) + 1;

			await client.query(
				`UPDATE public.customer_behavior_traits
         SET order_count = $3,
             last_order_at = $4,
             avg_order_value_cents = $5,
             order_hour_histogram = $6::int[],
             total_observations = $7,
             updated_at = now()
         WHERE franchise_id = $1 AND customer_id = $2`,
				[franchiseId, customerId, orderCount, newLast, newMean, hist, totObs],
			);
		}

		await client.query("COMMIT");
	} catch (err) {
		try {
			await client.query("ROLLBACK");
		} catch {
			/* ignore */
		}
		console.error(
			"[BEHAVIOR_TRAITS] recordOrderPlacedForCustomerBehaviorTraits failed:",
			err,
		);
	} finally {
		client.release();
	}
}
