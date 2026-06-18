// LogStore identity + health-check heartbeat once the KDS device is authenticated.

'use client';

import { useEffect } from 'react';
import LogStore from '@zorgo/universal/store/LogStore';
import { Platforms } from '@zorgo/universal/interfaces';
import type { DeviceRecord } from '@zorgo/universal/interfaces';
import type { KdsBootStatus } from '@/store/kdsDeviceStore';
import { collectKdsHealthChecks } from '@/lib/kdsHealthChecks';

export function useKdsHeartbeat(status: KdsBootStatus, device: DeviceRecord | null) {
	useEffect(() => {
		if (status !== 'authenticated' || !device?.location_id) return;

		LogStore.getState().setSignature({
			project_id: Platforms.KitchenDisplay,
			device_id: String(device.device_id),
			session_id: `kds_${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`,
			location_id: device.location_id,
		});
		LogStore.getState().startHeartbeat(collectKdsHealthChecks);

		return () => LogStore.getState().stopHeartbeat();
	}, [status, device]);
}
