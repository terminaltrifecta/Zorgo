// Same chime as POS (apps/zorgo_pos/assets/sounds/chime.mp3).

const CHIME_URL = '/sounds/chime.mp3';
let audio: HTMLAudioElement | null = null;

export function playOrderChime(): void {
	if (typeof window === 'undefined') return;
	if (localStorage.getItem('orderChime') === 'false') return;
	try {
		if (!audio) {
			audio = new Audio(CHIME_URL);
			audio.preload = 'auto';
		}
		audio.currentTime = 0;
		void audio.play().catch((err) => console.warn('[KDS] chime play failed:', err));
	} catch (err) {
		console.warn('[KDS] chime failed:', err);
	}
}
