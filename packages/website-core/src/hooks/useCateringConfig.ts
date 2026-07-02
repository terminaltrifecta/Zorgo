"use client";

import { MenuStore } from "@zorgo/universal/store";

export function useCateringConfig() {
	const franchiseCateringConfig = MenuStore(
		(state) => state.franchiseCateringConfig,
	);
	const franchiseDeliveryConfig = MenuStore(
		(state) => state.franchiseDeliveryConfig,
	);

	return {
		minimum_notice_hours: franchiseCateringConfig.minimum_notice_hours,
		minimum_people_required: franchiseCateringConfig.minimum_people_required,
		minimum_price: franchiseCateringConfig.minimum_price,
		does_cater: franchiseCateringConfig.does_cater,

		does_deliver: franchiseDeliveryConfig.does_deliver,
		delivery_fee_cents: franchiseDeliveryConfig.delivery_fee_cents,
		max_delivery_radius_miles: franchiseDeliveryConfig.max_delivery_radius_miles,
		cents_per_mile: franchiseDeliveryConfig.cents_per_mile,
	};
}
