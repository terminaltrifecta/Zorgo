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
	const signature = LogStore.getState().interactionSignature;

	// POS telemetry should never be emitted from website sessions.
	if (signature?.project_id === "website") {
		console.warn("[trackPosTelemetry] Suppressed website pos_telemetry event", {
			area,
			action,
			detail,
			context,
			project_id: signature.project_id,
		});
		return;
	}

	LogStore.getState().track("pos_telemetry", {
		area,
		action,
		detail,
		context,
	});
}
