// Polls activation status while pending; retries completion if already approved (like POS's usePosActivationPolling).

'use client';

import { useEffect } from 'react';
import useKdsDeviceStore, { POLL_ACTIVATION_MS } from '@/store/kdsDeviceStore';

export function useKdsActivationPolling() {
	const activationStatus = useKdsDeviceStore((s) => s.activation?.status);
	const requestId = useKdsDeviceStore((s) => s.activation?.requestId);
	const status = useKdsDeviceStore((s) => s.status);

	useEffect(() => {
		if (activationStatus !== 'pending' || !requestId) return;
		const id = setInterval(() => {
			void useKdsDeviceStore.getState().refreshActivationStatus();
		}, POLL_ACTIVATION_MS);
		return () => clearInterval(id);
	}, [activationStatus, requestId]);

	useEffect(() => {
		if (activationStatus !== 'approved' && activationStatus !== 'claimed') return;
		if (status === 'authenticated') return;
		void useKdsDeviceStore.getState().completeActivationAfterApproval();
	}, [activationStatus, status]);
}
