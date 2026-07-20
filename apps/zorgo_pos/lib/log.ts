import { createLog } from "@zorgo/universal/log";
import { SessionStore } from "@zorgo/native/store";
import { LocationStore } from "@zorgo/universal/store";

export const log = createLog({
	source: "pos",
	dev: false, //__DEV__,
	getContext: () => ({
		session_id:   SessionStore.getState().sessionId,
		location_id:  LocationStore.getState().selectedLocation?.location_id ?? null,
		franchise_id: LocationStore.getState().franchiseId ?? null,
	}),
});
