import type { FranchiseFeatureConfig } from "../franchiseFeatureConfigs";

const EARTH_RADIUS_MILES = 3958.8;

/** Haversine great-circle distance between two lat/lng coordinates (in miles). */
export function haversineDistanceMiles(
	lat1: number,
	lng1: number,
	lat2: number,
	lng2: number,
): number {
	const toRad = (deg: number) => (deg * Math.PI) / 180;
	const dLat = toRad(lat2 - lat1);
	const dLng = toRad(lng2 - lng1);
	const a =
		Math.sin(dLat / 2) ** 2 +
		Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
	return EARTH_RADIUS_MILES * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export interface DeliveryFeeBreakdown {
	/** Flat base delivery fee in cents. 0 when not configured. */
	baseFeeCents: number;
	/** Per-mile surcharge in cents for distance beyond max_delivery_radius_miles. 0 when within radius. */
	surchargeFeeCents: number;
	/** Sum of baseFeeCents + surchargeFeeCents. */
	totalFeeCents: number;
	/** Actual distance in miles, for display purposes. */
	distanceMiles: number;
	/** Excess miles beyond the free radius. 0 when within radius. */
	excessMiles: number;
}

/**
 * Calculate the delivery fee breakdown given a distance and the franchise delivery config.
 * All monetary values are in cents.
 */
export function calcDeliveryFeeCents(
	distanceMiles: number,
	config: FranchiseFeatureConfig<"delivery">,
): DeliveryFeeBreakdown {
	const baseFeeCents = config.delivery_fee_cents ?? 0;
	const maxRadius = config.max_delivery_radius_miles ?? Infinity;
	const centsPerMile = config.cents_per_mile ?? 0;

	const excessMiles = Math.max(0, distanceMiles - maxRadius);
	const surchargeFeeCents = Math.round(excessMiles * centsPerMile);

	return {
		baseFeeCents,
		surchargeFeeCents,
		totalFeeCents: baseFeeCents + surchargeFeeCents,
		distanceMiles,
		excessMiles,
	};
}
