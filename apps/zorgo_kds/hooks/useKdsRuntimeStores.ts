// Starts location-scoped stores once authenticated (analogue of POS's usePosLocationStores).

'use client';

import { useEffect } from 'react';
import OrderStore from '@zorgo/universal/store/OrderStore';
import LocationStore from '@zorgo/universal/store/LocationStore';
import useInventoryStore from '@zorgo/universal/store/InventoryStore';
import useTableStore from '@zorgo/universal/store/TableStore';
import DeviceSettingsStore from '@zorgo/universal/store/DeviceSettingsStore';
import { Platforms } from '@zorgo/universal/interfaces';
import type { DeviceRecord } from '@zorgo/universal/interfaces';
import type { DeviceStatus } from '@zorgo/universal/store/DeviceStore';

export function useKdsRuntimeStores(status: DeviceStatus, device: DeviceRecord | null) {
	useEffect(() => {
		if (status !== 'authenticated' || !device?.location_id) return;

		void OrderStore.getState().start(device.location_id);
		void DeviceSettingsStore.getState().initialize(device.device_id, Platforms.KitchenDisplay);

		void (async () => {
			await LocationStore.getState().initialize({ locationId: device.location_id });
			await useInventoryStore.getState().loadComponents();
			await useTableStore.getState().initialize();
		})();

		return () => {
			OrderStore.getState().cleanup();
			DeviceSettingsStore.getState().cleanup();
		};
	}, [status, device]);
}
