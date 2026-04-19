import type { MenuItem, ItemVariant, Location } from "@zorgo/universal/interfaces";
import { isLocationClosedByWeeklySchedule } from "@zorgo/universal";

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

/**
 * Returns true if the location is closed at the given instant (weekly hours + `force_close`).
 * Does not include `location_closures` — use `isLocationOrderingBlockedAt` from `@zorgo` for that.
 */
export function isLocationClosed(time: Date, location: Location): boolean {
	return isLocationClosedByWeeklySchedule(time, location);
}
