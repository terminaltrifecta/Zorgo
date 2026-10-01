import { addMinutes, roundToNearestMinutes } from "date-fns";

export const RESCHEDULE_STEPS_MINUTES = [-15, -5, 5, 15];

/**
 * Where the time editor starts. An overdue order starts from the next 5-minute
 * mark — nudging forward from a time that has already passed would take a dozen
 * taps to mean anything.
 */
export function rescheduleStartTime(currentDue: Date, now: Date): Date {
	if (currentDue >= now) return currentDue;
	return roundToNearestMinutes(now, { nearestTo: 5, roundingMethod: "ceil" });
}

/** Pushing later is always allowed; pulling earlier can't land in the past. */
export function canShiftBy(from: Date, minutes: number, now: Date): boolean {
	return minutes > 0 || addMinutes(from, minutes) >= now;
}

export function formatShift(minutes: number): string {
	if (minutes === 0) return "No change";
	return `${minutes > 0 ? "+" : "−"}${Math.abs(minutes)} min`;
}
