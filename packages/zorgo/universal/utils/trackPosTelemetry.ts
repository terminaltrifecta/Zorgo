export type PosTelemetryArea =
	| "auth"
	| "session"
	| "realtime"
	| "location"
	| "orders"
	| "menu"
	| "device"
	| "peripheral"
	| "cash";

/**
 * @deprecated Legacy `interactions` queue — replaced by `createLog()` + `POST /events`.
 * Insert body disabled; signature kept until POS/kiosk/KDS callers are migrated.
 */
export function trackPosTelemetry(
	area: PosTelemetryArea,
	action: string,
	detail?: string,
	context?: Record<string, string | number | boolean>,
): void {
	// LogStore.getState().track("pos_telemetry", { area, action, detail, context });
}
