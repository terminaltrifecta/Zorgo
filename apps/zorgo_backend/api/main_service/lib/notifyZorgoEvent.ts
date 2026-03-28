import type { ZorgoEventName } from "@zorgo/universal";

const AGENT_SERVICE_URL = process.env.AGENT_SERVICE_URL;
const SECRET = process.env.ZORGO_INTERNAL_SERVICE_SECRET;

/**
 * Fire-and-forget notification to the agent service.
 * Never throws — failures are logged so calling code (webhooks, charges) is unaffected.
 */
export function notifyZorgoEvent(
	eventName: ZorgoEventName,
	franchiseId: number,
	payload: Record<string, unknown> = {},
	locationId?: number,
): void {
	if (!AGENT_SERVICE_URL || !SECRET) return;

	fetch(`${AGENT_SERVICE_URL}/internal/zorgo-events`, {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			"X-Zorgo-Internal-Secret": SECRET,
		},
		body: JSON.stringify({
			eventName,
			franchiseId,
			locationId,
			payload,
		}),
	}).catch((err) => {
		console.error(
			`[notifyZorgoEvent] Failed to emit "${eventName}" for franchise ${franchiseId}:`,
			err.message,
		);
	});
}