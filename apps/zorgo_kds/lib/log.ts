import { createLog } from '@zorgo/universal/log';
import LocationStore from '@zorgo/universal/store/LocationStore';

export const log = createLog({
	source: 'kds',
	dev: process.env.NODE_ENV !== 'production',
	getContext: () => ({
		location_id: LocationStore.getState().selectedLocation?.location_id ?? null,
		franchise_id: LocationStore.getState().franchiseId ?? null,
	}),
});
