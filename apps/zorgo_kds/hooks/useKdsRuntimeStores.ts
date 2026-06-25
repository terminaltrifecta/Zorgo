// Starts location-scoped stores once authenticated (analogue of POS's usePosLocationStores).

'use client';

import { useEffect } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@zorgo/universal/utils/supabase';
import OrderStore from '@zorgo/universal/store/OrderStore';
import LocationStore from '@zorgo/universal/store/LocationStore';
import useInventoryStore from '@zorgo/universal/store/InventoryStore';
import useTableStore from '@zorgo/universal/store/TableStore';
import DeviceSettingsStore from '@zorgo/universal/store/DeviceSettingsStore';
import { Platforms } from '@zorgo/universal/interfaces';
import type { DeviceRecord } from '@zorgo/universal/interfaces';
import type { KdsBootStatus } from '@/store/kdsDeviceStore';

export function useKdsRuntimeStores(
	status: KdsBootStatus,
	device: DeviceRecord | null,
	user: User | null,
) {
	useEffect(() => {
		if (status !== 'authenticated' || !device?.location_id) return;

		OrderStore.getState().setSupabaseClient(supabase);
		void OrderStore.getState().start(device.location_id);
		void DeviceSettingsStore.getState().initialize(device.device_id, Platforms.KitchenDisplay);

		void (async () => {
			await LocationStore.getState().initialize({
				device,
				user: user ?? undefined,
			});
			await useInventoryStore.getState().loadComponents();
			await useTableStore.getState().initialize();
		})();

		return () => {
			OrderStore.getState().cleanup();
			DeviceSettingsStore.getState().cleanup();
		};
	}, [status, device, user]);
}
