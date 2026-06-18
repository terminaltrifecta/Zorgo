// Always-mounted boot orchestrator (like POS's <Mount/>); lives at the layout root so the order
// channel + heartbeat survive route changes. Renders nothing.

'use client';

import { useEffect } from 'react';
import useKdsDeviceStore from '@/store/kdsDeviceStore';
import { useKdsActivationPolling } from '@/hooks/useKdsActivationPolling';
import { useKdsRuntimeStores } from '@/hooks/useKdsRuntimeStores';
import { useKdsHeartbeat } from '@/hooks/useKdsHeartbeat';

export default function KdsMount() {
	const status = useKdsDeviceStore((s) => s.status);
	const device = useKdsDeviceStore((s) => s.device);
	const user = useKdsDeviceStore((s) => s.user);

	useEffect(() => {
		const store = useKdsDeviceStore.getState();
		store.attachAuthListener();
		void store.initialize();
	}, []);

	useKdsActivationPolling();
	useKdsRuntimeStores(status, device, user);
	useKdsHeartbeat(status, device);

	return null;
}
