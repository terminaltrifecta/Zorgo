import { endOfDay, startOfDay } from "date-fns";

/**
 * Inclusive [start, end] instants for querying `timestamptz` (e.g. orders.time_placed)
 * for one calendar day in the host's local timezone. Postgres compares correctly in UTC.
 */
export function localDayOrderBounds(day: Date) {
	const start = startOfDay(day);
	const end = endOfDay(day);
	return { start, end };
}
