// Same chime as POS (apps/zorgo_pos/assets/sounds/chime.mp3).
// Playback lives here; enable/volume come from DeviceSettingsStore.

import DeviceSettingsStore from '@zorgo/universal/store/DeviceSettingsStore';
import type { KdsDeviceSettings } from '@zorgo/universal/schemas/deviceSettingsSchemas';
import { fetchDefaultSettingsByPlatform } from '@zorgo/universal/utils/deviceSettingsUtils';

const CHIME_URL = '/sounds/chime.mp3';
let orderAudio: HTMLAudioElement | null = null;
let changeAudio: HTMLAudioElement | null = null;

function getSoundSettings() {
	const settings = DeviceSettingsStore.getState().settings as KdsDeviceSettings | null;
	return (settings ?? fetchDefaultSettingsByPlatform('kitchen_display')).sounds;
}

function applyVolume(audio: HTMLAudioElement) {
	audio.volume = getSoundSettings().volume / 100;
}

export function playOrderChime(): void {
	if (typeof window === 'undefined') return;
	const sounds = getSoundSettings();
	if (!sounds.orderChimeEnabled) return;
	try {
		if (!orderAudio) {
			orderAudio = new Audio(CHIME_URL);
			orderAudio.preload = 'auto';
		}
		applyVolume(orderAudio);
		orderAudio.currentTime = 0;
		void orderAudio.play().catch((err) => console.warn('[KDS] chime play failed:', err));
	} catch (err) {
		console.warn('[KDS] chime failed:', err);
	}
}

/** Higher pitch — distinguish POS edits from new tickets. */
export function playChangeMadeChime(): void {
	if (typeof window === 'undefined') return;
	const sounds = getSoundSettings();
	if (!sounds.changeMadeChimeEnabled) return;
	try {
		if (!changeAudio) {
			changeAudio = new Audio(CHIME_URL);
			changeAudio.preload = 'auto';
			changeAudio.playbackRate = 1.45;
		}
		applyVolume(changeAudio);
		changeAudio.currentTime = 0;
		void changeAudio.play().catch((err) => console.warn('[KDS] change chime play failed:', err));
	} catch (err) {
		console.warn('[KDS] change chime failed:', err);
	}
}
