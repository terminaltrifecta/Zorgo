import { createLog } from "@zorgo/universal/log";
import WebsiteCoreStore from "@zorgo/universal/store/WebsiteCoreStore";
import { LocationStore } from "@zorgo/universal/store";

export const log = createLog({
	source: "restaurant_site",
	dev: process.env.NODE_ENV === "development",
	getContext: () => {
		const { sessionId, anonymousId, config } = WebsiteCoreStore.getState();
		const { selectedLocation, franchiseId } = LocationStore.getState();
		return {
			session_id:   sessionId,
			anonymous_id: anonymousId,
			location_id:  selectedLocation?.location_id ?? (config.locationId != null ? Number(config.locationId) : null),
			franchise_id: franchiseId ?? (config.franchiseId != null ? Number(config.franchiseId) : null),
		};
	},
});
