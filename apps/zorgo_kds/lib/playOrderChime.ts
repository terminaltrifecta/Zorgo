// Same chime as POS (apps/zorgo_pos/assets/sounds/chime.mp3).

const CHIME_URL = '/sounds/chime.mp3';
let orderAudio: HTMLAudioElement | null = null;
let changeAudio: HTMLAudioElement | null = null;

export function playOrderChime(): void {
	if (typeof window === 'undefined') return;
	if (localStorage.getItem('orderChime') === 'false') return;
	try {
		if (!orderAudio) {
			orderAudio = new Audio(CHIME_URL);
			orderAudio.preload = 'auto';
		}
		orderAudio.currentTime = 0;
		void orderAudio.play().catch((err) => console.warn('[KDS] chime play failed:', err));
	} catch (err) {
		console.warn('[KDS] chime failed:', err);
	}
}

/** Higher pitch — distinguish POS edits from new tickets. */
export function playChangeMadeChime(): void {
	if (typeof window === 'undefined') return;
	if (localStorage.getItem('changeMadeChime') === 'false') return;
	try {
		if (!changeAudio) {
			changeAudio = new Audio(CHIME_URL);
			changeAudio.preload = 'auto';
			changeAudio.playbackRate = 1.45;
		}
		changeAudio.currentTime = 0;
		void changeAudio.play().catch((err) => console.warn('[KDS] change chime play failed:', err));
	} catch (err) {
		console.warn('[KDS] change chime failed:', err);
	}
}
