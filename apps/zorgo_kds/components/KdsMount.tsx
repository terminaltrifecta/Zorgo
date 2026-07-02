'use client';

import { useEffect } from 'react';
import { isTauri } from '@tauri-apps/api/core';
import useDeviceStore from '@zorgo/universal/store/DeviceStore';
import { registerTokenProvider } from '@zorgo/universal/utils/api';

registerTokenProvider(() => useDeviceStore.getState().getToken());
import { setDeviceSettingsPersistStorage } from '@zorgo/universal/store/DeviceSettingsStore';
import { createTauriPersistStorage } from '@/lib/tauriPersistStorage';
import { authStorage, getOrCreateAndroidId } from '@/lib/deviceAuth';
import { useKdsRuntimeStores } from '@/hooks/useKdsRuntimeStores';
import { useKdsHeartbeat } from '@/hooks/useKdsHeartbeat';

export default function KdsMount() {
	const status = useDeviceStore((s) => s.status);
	const device = useDeviceStore((s) => s.device);

	useEffect(() => {
		if (isTauri()) setDeviceSettingsPersistStorage(createTauriPersistStorage());

		void useDeviceStore.getState().initialize('kitchen_display', {
			getAndroidId: getOrCreateAndroidId,
			getDeviceName: () => 'Tauri Kitchen Display',
			authStorage,
		});
		return () => useDeviceStore.getState().cleanup();
	}, []);

	useKdsRuntimeStores(status, device);
	useKdsHeartbeat(status, device);

	return null;
}
