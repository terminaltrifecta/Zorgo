// Same chime as POS (apps/zorgo_pos/assets/sounds/chime.mp3).
// Web Audio gain — HTMLAudioElement.volume is ignored on most Android WebViews.

import { getKdsDeviceSettings } from '@/hooks/useKdsDeviceSettings';

const CHIME_URL = '/sounds/chime.mp3';

let audioContext: AudioContext | null = null;
let chimeBuffer: AudioBuffer | null = null;
let loadPromise: Promise<void> | null = null;
let unlockBound = false;

function getSoundSettings() {
	return getKdsDeviceSettings().sounds;
}

function clampVolume(volume: number): number {
	return Math.max(0, Math.min(1, volume / 100));
}

function getAudioContext(): AudioContext {
	if (!audioContext) {
		audioContext = new AudioContext();
	}
	return audioContext;
}

async function ensureChimeBuffer(): Promise<AudioBuffer> {
	if (chimeBuffer) return chimeBuffer;

	if (!loadPromise) {
		loadPromise = (async () => {
			const ctx = getAudioContext();
			const res = await fetch(CHIME_URL);
			if (!res.ok) throw new Error(`Failed to load chime: ${res.status}`);
			const data = await res.arrayBuffer();
			chimeBuffer = await ctx.decodeAudioData(data);
		})();
	}

	await loadPromise;
	if (!chimeBuffer) throw new Error('Chime buffer missing after load');
	return chimeBuffer;
}

async function playChimeWithGain(volumePercent: number, playbackRate = 1): Promise<void> {
	const ctx = getAudioContext();
	if (ctx.state === 'suspended') {
		await ctx.resume();
	}

	const buffer = await ensureChimeBuffer();
	const source = ctx.createBufferSource();
	source.buffer = buffer;
	source.playbackRate.value = playbackRate;

	const gain = ctx.createGain();
	gain.gain.value = clampVolume(volumePercent);

	source.connect(gain);
	gain.connect(ctx.destination);
	source.start(0);
}

/** Preview at a specific volume (e.g. while dragging the settings slider). */
export function previewOrderChime(volume: number): void {
	if (typeof window === 'undefined') return;
	void playChimeWithGain(volume).catch((err) =>
		console.warn('[KDS] chime preview failed:', err),
	);
}

export function playOrderChime(): void {
	if (typeof window === 'undefined') return;
	const sounds = getSoundSettings();
	if (!sounds.orderChimeEnabled) return;
	void playChimeWithGain(sounds.volume).catch((err) =>
		console.warn('[KDS] chime play failed:', err),
	);
}

/**
 * Web Audio contexts start `suspended` until a user gesture, and they can only be resumed
 * from inside one. A KDS sits idle between taps, so the first new-order chime would fire into
 * a suspended context and play nothing. Prime + warm the context on the first interaction so
 * later programmatic chimes work. Idempotent; safe to call on every board mount.
 */
export function setupAudioUnlock(): void {
	if (unlockBound || typeof window === 'undefined') return;
	unlockBound = true;

	const unlock = () => {
		const ctx = getAudioContext();
		if (ctx.state === 'suspended') void ctx.resume();
		void ensureChimeBuffer().catch(() => {}); // warm the decode cache
		window.removeEventListener('pointerdown', unlock);
		window.removeEventListener('keydown', unlock);
		window.removeEventListener('touchstart', unlock);
	};

	window.addEventListener('pointerdown', unlock, { passive: true });
	window.addEventListener('keydown', unlock);
	window.addEventListener('touchstart', unlock, { passive: true });
}

/** Higher pitch — distinguish POS edits from new tickets. */
export function playChangeMadeChime(): void {
	if (typeof window === 'undefined') return;
	const sounds = getSoundSettings();
	if (!sounds.changeMadeChimeEnabled) return;
	void playChimeWithGain(sounds.volume, 1.45).catch((err) =>
		console.warn('[KDS] change chime play failed:', err),
	);
}
