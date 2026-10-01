import type { SupabaseClient } from "@supabase/supabase-js";
import { isBefore } from "date-fns";
import { formatInTimeZone, toDate } from "date-fns-tz";
import type { Location, LocationClosure } from "../interfaces";
import { ORDER_STORE_CONSTANTS } from "../constants";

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

/** The open/close instants of one calendar day's window, in LOCATION_ORDERING_TIMEZONE. */
export interface LocationWindow {
	/** Lowercase weekday the window's hours were read from. */
	day: (typeof DAYS)[number];
	open: Date;
	close: Date;
}

/**
 * "11:00:00+00" -> "11:00". The stored offset is an artifact of the
 * `time with time zone` column; the digits are the location's wall clock.
 */
export function wallTime(value: string): string {
	return value.replace(/[+-].*$/, "").trim().slice(0, 5);
}

/** Earliest pickup date/time (DateTime field strings, in LOCATION_ORDERING_TIMEZONE) that clears a minimum-notice window given in minutes. */
export function earliestOrderingSlot(
	minimumNoticeMinutes: number,
	now = new Date(),
): { date: string; time: string } {
	const earliest = new Date(now.getTime() + minimumNoticeMinutes * 60000);
	return {
		date: formatInTimeZone(earliest, LOCATION_ORDERING_TIMEZONE, "yyyy-MM-dd"),
		time: formatInTimeZone(earliest, LOCATION_ORDERING_TIMEZONE, "HH:mm"),
	};
}

/** Combines a DateTime field's date+time strings (LOCATION_ORDERING_TIMEZONE) into the instant they represent. */
export function orderingInstant(date: string, time: string): Date {
	return toDate(`${date}T${time}:00`, { timeZone: LOCATION_ORDERING_TIMEZONE });
}

/**
 * The open/close instants for the day `dayOffset` days from `at`, read in
 * LOCATION_ORDERING_TIMEZONE. Null when that weekday has no hours set.
 *
 * A close at or before the open is read as closing after midnight, so an
 * 11pm–2am window is one continuous night rather than a closed day.
 */
export function locationWindowOn(
	at: Date,
	location: Location,
	dayOffset = 0,
): LocationWindow | null {
	// Anchored at noon UTC so stepping whole days can never cross a date
	// boundary the way adding 24h to a midnight-adjacent instant can.
	const anchor = new Date(
		`${formatInTimeZone(at, LOCATION_ORDERING_TIMEZONE, "yyyy-MM-dd")}T12:00:00Z`,
	);
	anchor.setUTCDate(anchor.getUTCDate() + dayOffset);
	const dateStr = anchor.toISOString().slice(0, 10);
	const day = DAYS[anchor.getUTCDay()]!;

	const open = location[`${day}_open` as keyof Location] as string | undefined;
	const close = location[`${day}_close` as keyof Location] as string | undefined;
	if (!open || !close) return null;

	const openAt = toDate(`${dateStr}T${wallTime(open)}`, {
		timeZone: LOCATION_ORDERING_TIMEZONE,
	});
	let closeAt = toDate(`${dateStr}T${wallTime(close)}`, {
		timeZone: LOCATION_ORDERING_TIMEZONE,
	});
	if (closeAt <= openAt) closeAt = new Date(closeAt.getTime() + 24 * 60 * 60 * 1000);

	return { day, open: openAt, close: closeAt };
}

/**
 * True when the location is outside its weekly open window at `at`
 * (includes `force_close`). Yesterday's window is checked too, so the small
 * hours of an overnight window still count as open.
 */
export function isLocationClosedByWeeklySchedule(at: Date, location: Location): boolean {
	if (location.force_close) return true;

	for (const offset of [-1, 0]) {
		const window = locationWindowOn(at, location, offset);
		if (window && !isBefore(at, window.open) && isBefore(at, window.close)) {
			return false;
		}
	}
	return true;
}

/**
 * Why a customer-facing order can't be taken at this location right now, as a
 * sentence to show the customer — or null when it can. Only the staff-controlled
 * switches are judged here; weekly hours and closures are a separate concern.
 * Shared by checkout and order creation so the two can never disagree.
 */
export function orderIntakeBlockReason(
	location: Pick<Location, "name" | "force_close" | "delivery_paused">,
	typeId: number | null | undefined,
): string | null {
	if (location.force_close) return `${location.name} isn't accepting orders right now.`;
	if (typeId === ORDER_STORE_CONSTANTS.ORDER_TYPE.DELIVERY && location.delivery_paused) {
		return `${location.name} isn't taking delivery orders right now.`;
	}
	return null;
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
