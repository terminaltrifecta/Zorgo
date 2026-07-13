import { LocationStore, createLog } from "@zorgo/universal";
import WebsiteCoreStore from "@zorgo/universal/store/WebsiteCoreStore";

export const log = createLog({
	source: "restaurant_site",
	dev: false, // process.env.NODE_ENV === "development",
	getContext: () => {
		const { sessionId, anonymousId, config } = WebsiteCoreStore.getState();
		const { selectedLocation, franchiseId } = LocationStore.getState();
		return {
			session_id:   sessionId,
			anonymous_id: anonymousId,
			location_id:  selectedLocation?.location_id ?? null,
			franchise_id: franchiseId ?? Number(config.franchiseId) ?? null,
		};
	},
});
