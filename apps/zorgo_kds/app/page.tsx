'use client';

import DeviceStatusScreen from '@/components/DeviceStatusScreen';
import KdsBoard from '@/components/KdsBoard';
import useDeviceStore from '@zorgo/universal/store/DeviceStore';

export default function Home() {
	const status = useDeviceStore((s) => s.status);

	if (status === 'loading') {
		return (
			<div className="h-screen flex items-center justify-center bg-primaryBg text-white/70">
				Loading…
			</div>
		);
	}

	if (status !== 'authenticated') {
		return <DeviceStatusScreen />;
	}

	return <KdsBoard />;
}
