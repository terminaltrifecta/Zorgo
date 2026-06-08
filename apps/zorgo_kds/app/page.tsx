'use client';

import Activation from '@/components/Activation';
import KdsBoard from '@/components/KdsBoard';
import SignedOutScreen from '@/components/SignedOutScreen';
import { useKdsBootContext } from '@/lib/KdsBootContext';

export default function Home() {
	const boot = useKdsBootContext();

	if (boot.status === 'loading') {
		return (
			<div className="h-screen flex items-center justify-center bg-primaryBg text-white/70">
				Loading…
			</div>
		);
	}

	if (boot.status === 'signed_out') {
		return <SignedOutScreen boot={boot} />;
	}

	if (boot.status === 'activation_required' || boot.status === 'error') {
		return (
			<Activation
				activation={boot.activation}
				error={boot.error}
				onStart={boot.startActivation}
			/>
		);
	}

	return <KdsBoard />;
}
