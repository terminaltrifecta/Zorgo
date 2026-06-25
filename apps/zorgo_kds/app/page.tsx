'use client';

import Activation from '@/components/Activation';
import KdsBoard from '@/components/KdsBoard';
import SignedOutScreen from '@/components/SignedOutScreen';
import useKdsDeviceStore from '@/store/kdsDeviceStore';

export default function Home() {
	const status = useKdsDeviceStore((s) => s.status);
	const activation = useKdsDeviceStore((s) => s.activation);
	const error = useKdsDeviceStore((s) => s.error);
	const startActivation = useKdsDeviceStore((s) => s.startActivation);

	if (status === 'loading') {
		return (
			<div className="h-screen flex items-center justify-center bg-primaryBg text-white/70">
				Loading…
			</div>
		);
	}

	if (status === 'signed_out') {
		return <SignedOutScreen />;
	}

	if (status === 'activation_required' || status === 'error') {
		return <Activation activation={activation} error={error} onStart={startActivation} />;
	}

	return <KdsBoard />;
}
