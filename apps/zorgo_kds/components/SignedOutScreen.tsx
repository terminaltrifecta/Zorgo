'use client';

import { useRouter } from 'next/navigation';
import useKdsDeviceStore from '@/store/kdsDeviceStore';

export default function SignedOutScreen() {
	const router = useRouter();
	const reauthPending = useKdsDeviceStore((s) => s.reauthPending);
	const error = useKdsDeviceStore((s) => s.error);
	const forceReauth = useKdsDeviceStore((s) => s.forceReauth);

	return (
		<div className="min-h-screen flex items-center justify-center bg-primaryBg p-8">
			<div className="bg-lighterBg border border-white/10 rounded-2xl p-10 max-w-md w-full text-center">
				<h1 className="text-2xl font-semibold mb-2 text-white">Signed out</h1>
				<p className="text-white/60 mb-8">
					This display is paired but not connected. Reconnect or open settings.
				</p>
				<div className="flex flex-col gap-3">
					<button
						type="button"
						onClick={() => void forceReauth()}
						disabled={reauthPending}
						className="px-5 py-3 rounded-xl bg-white text-primaryBg font-semibold hover:bg-white/90 transition-colors disabled:opacity-50"
					>
						{reauthPending ? 'Reconnecting…' : 'Force re-auth'}
					</button>
					<button
						type="button"
						onClick={() => router.push('/settings')}
						className="px-5 py-3 rounded-xl border border-white/10 text-white/85 font-medium hover:border-white/30 transition-colors"
					>
						Settings
					</button>
				</div>
				{error ? <p className="text-red-400 text-sm mt-4">{error}</p> : null}
			</div>
		</div>
	);
}
