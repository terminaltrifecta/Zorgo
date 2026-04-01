export const VECTOR_SIZE = 336; // 7 days × 48 half-hour slots

export function slotIndex(date: Date): number {
	const day = date.getUTCDay();
	const hour = date.getUTCHours();
	const half = date.getUTCMinutes() >= 30 ? 1 : 0;
	return day * 48 + hour * 2 + half;
}
