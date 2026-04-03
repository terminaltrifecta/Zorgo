export const VECTOR_SIZE = 336; // 7 days × 48 half-hour slots

export const DEFAULT_TIMEZONE = "America/New_York";

export function slotIndex(date: Date, timezone: string = DEFAULT_TIMEZONE): number {
	const localized = new Date(date.toLocaleString("en-US", { timeZone: timezone }));
	const day = localized.getDay();
	const hour = localized.getHours();
	const half = localized.getMinutes() >= 30 ? 1 : 0;
	return day * 48 + hour * 2 + half;
}
