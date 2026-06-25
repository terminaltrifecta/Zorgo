// Activation screen: shown until the device pairs.
//
// First mount: requests an activation code from the server.
// While pending: polls handled by useKdsActivationPolling; this just displays the code + status.
// On reject/expire: surfaces a "Generate new code" CTA that rerolls the secret.

'use client';

import { useEffect, useRef } from 'react';
import type { DeviceActivationState } from '@/lib/deviceAuth';

interface Props {
	activation: DeviceActivationState | null;
	error: string | null;
	onStart: (forceNew?: boolean) => Promise<DeviceActivationState | null>;
}

export default function Activation({ activation, error, onStart }: Props) {
	const requestStartedRef = useRef(false);

	useEffect(() => {
		if (activation || requestStartedRef.current) return;
		requestStartedRef.current = true;
		void onStart(false);
	}, [activation, onStart]);

	const isExpiredOrRejected =
		activation?.status === 'rejected' ||
		(activation?.expiresAt && new Date(activation.expiresAt) < new Date());

	return (
		<div className="min-h-screen flex items-center justify-center bg-primaryBg p-8">
			<div className="bg-lighterBg border border-white/10 rounded-2xl p-10 max-w-md w-full text-center">
				<h1 className="text-2xl font-semibold mb-2 text-white">Pair this kitchen display</h1>
				<p className="text-white/60 mb-8">
					Approve the code below in your Zorgo dashboard under Devices.
				</p>

				{activation ? (
					<div className="font-mono text-5xl tracking-widest font-bold mb-6 text-white tabular-nums">
						{activation.activationCode}
					</div>
				) : (
					<div className="text-white/50 mb-6">Requesting code…</div>
				)}

				<div className="text-sm text-white/50 mb-6">
					Status: <span className="font-medium text-white/80">{activation?.status ?? 'idle'}</span>
				</div>

				{(isExpiredOrRejected || error) && (
					<button
						type="button"
						onClick={() => void onStart(true)}
						className="px-5 py-3 rounded-xl bg-white text-primaryBg font-semibold hover:bg-white/90 transition-colors"
					>
						Generate new code
					</button>
				)}

				{error && <p className="text-red-400 text-sm mt-4">{error}</p>}
			</div>
		</div>
	);
}
