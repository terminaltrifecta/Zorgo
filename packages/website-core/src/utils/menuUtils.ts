import type { MenuItem, ItemVariant, Location } from "@zorgo/universal/interfaces";
import { formatInTimeZone, toDate } from "date-fns-tz";
import { isAfter, isBefore } from "date-fns";

/**
 * Formats a price in cents to a dollar string
 */
function formatPrice(price: number): string {
	return `$${(price / 100).toFixed(2)}`;
}

/**
 * Gets the price display for a menu item
 * Returns single price if one variant, or price range if multiple variants
 */
export function getItemPriceDisplay(item: MenuItem): string {
	if (!item.variants || item.variants.length === 0) {
		return "$0.00";
	}

	if (item.variants.length === 1) {
		return formatPrice(item.variants[0]?.price ?? 0);
	}

	// Multiple variants - show price range
	const prices = item.variants.map((v) => v.price);
	const minPrice = Math.min(...prices);
	const maxPrice = Math.max(...prices);

	if (minPrice === maxPrice) {
		return formatPrice(minPrice);
	}

	return `${formatPrice(minPrice)} - ${formatPrice(maxPrice)}`;
}

/**
 * Gets the default variant (first variant) or null if no variants
 */
export function getDefaultVariant(item: MenuItem): ItemVariant | null {
	if (!item.variants || item.variants.length === 0) {
		return null;
	}
	return item.variants[0] || null;
}

/**
 * Gets item description from variants
 * Uses first variant's components, or aggregates from all variants
 */
export function getItemDescription(
	item: MenuItem,
	maxComponents: number = 3
): string | null {
	if (!item.variants || item.variants.length === 0) {
		return null;
	}

	// Use first variant's components for description
	const firstVariant = item.variants[0];
    if (!firstVariant) return null;
    
	if (!firstVariant.components || firstVariant.components.length === 0) {
		return null;
	}

	return firstVariant.components
		.slice(0, maxComponents)
		.map((comp) => comp.name)
		.join(", ");
}

/** Timezone used for location open/closed checks (opinionated). */
const LOCATION_CHECK_TIMEZONE = "America/New_York";


/**
 * Returns true if the location is closed at the given time.
 * Uses location.force_close if set; otherwise checks day-of-week hours in America/New_York.
 * Open/close strings (e.g. "09:15:00+00") are interpreted as local time in that timezone, not UTC.
 */
export function isLocationClosed(time: Date, location: Location): boolean {
	if (location.force_close) return true;

	const days = [
		"sunday",
		"monday",
		"tuesday",
		"wednesday",
		"thursday",
		"friday",
		"saturday",
	] as const;
	const dayName = days[time.getDay()];

	const open = location[`${dayName}_open` as keyof Location] as string;
	const close = location[`${dayName}_close` as keyof Location] as string;

	const now = new Date();

	// Date in the location's timezone
	const todayDateStr = formatInTimeZone(time, LOCATION_CHECK_TIMEZONE, "yyyy-MM-dd");

	// get rid of timezone offset
	const openTimePart = open.replace(/[+-].*$/, "").trim();
	const closeTimePart = close.replace(/[+-].*$/, "").trim();

	const openISO = `${todayDateStr}T${openTimePart}`;
	const closeISO = `${todayDateStr}T${closeTimePart}`;

	// Parse as local time in America/New_York
	const openTime = toDate(openISO, { timeZone: LOCATION_CHECK_TIMEZONE });
	const closeTime = toDate(closeISO, { timeZone: LOCATION_CHECK_TIMEZONE });

	const afterOpen = isAfter(now, openTime);
	const beforeClose = isBefore(now, closeTime);

	return !(afterOpen && beforeClose);
}
