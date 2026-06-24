import type { SupabaseClient } from "@supabase/supabase-js";
import { isBefore } from "date-fns";
import { formatInTimeZone, toDate } from "date-fns-tz";
import type { Location, LocationClosure } from "../interfaces";

export type LocationOrderingKind = "orders" | "catering";

/** Same opinionated TZ as legacy menu checks. */
export const LOCATION_ORDERING_TIMEZONE = "America/New_York";

const DAYS = [
	"sunday",
	"monday",
	"tuesday",
	"wednesday",
	"thursday",
	"friday",
	"saturday",
] as const;

/**
 * True when the location is outside its weekly open window at `at`
 * (includes `force_close`). Uses LOCATION_ORDERING_TIMEZONE for day boundaries.
 */
export function isLocationClosedByWeeklySchedule(at: Date, location: Location): boolean {
	if (location.force_close) return true;

	const dayName = DAYS[at.getDay()];
	const open = location[`${dayName}_open` as keyof Location] as string | undefined;
	const close = location[`${dayName}_close` as keyof Location] as string | undefined;
	if (!open || !close) return true;

	const todayDateStr = formatInTimeZone(at, LOCATION_ORDERING_TIMEZONE, "yyyy-MM-dd");

	const openTimePart = open.replace(/[+-].*$/, "").trim();
	const closeTimePart = close.replace(/[+-].*$/, "").trim();

	const openISO = `${todayDateStr}T${openTimePart}`;
	const closeISO = `${todayDateStr}T${closeTimePart}`;

	const openTime = toDate(openISO, { timeZone: LOCATION_ORDERING_TIMEZONE });
	const closeTime = toDate(closeISO, { timeZone: LOCATION_ORDERING_TIMEZONE });

	const openOk = !isBefore(at, openTime);
	const closeOk = isBefore(at, closeTime);

	return !(openOk && closeOk);
}

/**
 * True when `location_closures` marks the calendar day closed for the given flow.
 */
export function isLocationClosedByClosuresTable(
	at: Date,
	locationId: number,
	closures: LocationClosure[],
	kind: LocationOrderingKind,
): boolean {
	const day = formatInTimeZone(at, LOCATION_ORDERING_TIMEZONE, "yyyy-MM-dd");

	for (const row of closures) {
		if (row.location_id !== locationId) continue;
		const rowDay = formatInTimeZone(new Date(row.date), LOCATION_ORDERING_TIMEZONE, "yyyy-MM-dd");
		if (rowDay !== day) continue;
		if (kind === "orders" && Boolean(row.orders_closed)) return true;
		if (kind === "catering" && Boolean(row.catering_closed)) return true;
	}
	return false;
}

export interface LocationOrderingBlockedOptions {
	kind?: LocationOrderingKind;
	/** When true (default), times before the current instant are blocked. */
	blockIfInPast?: boolean;
}

/**
 * Single client-side check: blocked if missing location, in the past (optional),
 * `force_close`, outside weekly hours, or `location_closures` for that calendar day.
 */
export function isLocationOrderingBlockedAt(
	at: Date,
	location: Location | null,
	closures: LocationClosure[],
	options?: LocationOrderingBlockedOptions,
): boolean {
	if (!location || location.location_id === 0) return true;

	const kind = options?.kind ?? "orders";
	const blockIfInPast = options?.blockIfInPast !== false;
	if (blockIfInPast && at.getTime() < Date.now()) {
		return true;
	}

	if (isLocationClosedByWeeklySchedule(at, location)) return true;
	if (isLocationClosedByClosuresTable(at, location.location_id, closures, kind)) return true;

	return false;
}

/**
 * Loads `location_closures` rows for the given location ids (Supabase anon / user client).
 */
export async function fetchLocationClosuresForLocations(
	client: SupabaseClient,
	locationIds: number[],
): Promise<LocationClosure[]> {
	if (locationIds.length === 0) return [];

	const { data, error } = await client
		.from("location_closures")
		.select("id, franchise_id, location_id, orders_closed, catering_closed, date")
		.in("location_id", locationIds);

	if (error) {
		console.error("[fetchLocationClosuresForLocations]", error.message);
		return [];
	}

	return (data ?? []) as LocationClosure[];
}
