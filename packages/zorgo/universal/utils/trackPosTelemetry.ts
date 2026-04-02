import LogStore from "../store/LogStore";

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
 * Queues a validated `pos_telemetry` interaction (no-op if LogStore signature/metadata unset).
 */
export function trackPosTelemetry(
	area: PosTelemetryArea,
	action: string,
	detail?: string,
	context?: Record<string, string | number | boolean>,
): void {
	LogStore.getState().track("pos_telemetry", {
		area,
		action,
		detail,
		context,
	});
}
