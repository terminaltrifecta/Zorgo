'use client';

import { useEffect } from 'react';
import type { DeviceRecord } from '@zorgo/universal/interfaces';
import type { DeviceStatus } from '@zorgo/universal/store/DeviceStore';
import HealthStore from '@zorgo/universal/store/HealthStore';
import { collectKdsHealth } from '@/lib/kdsHealthChecks';

export function useKdsHeartbeat(status: DeviceStatus, device: DeviceRecord | null) {
	useEffect(() => {
		if (status !== 'authenticated' || !device?.location_id) return;

		HealthStore.getState().startHeartbeat(collectKdsHealth, 10 * 60 * 1000);
		return () => HealthStore.getState().stopHeartbeat();
	}, [status, device]);
}
