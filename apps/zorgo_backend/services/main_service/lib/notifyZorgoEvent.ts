import type { ZorgoEventName } from "@zorgo/universal";
import { emitAgentEvent } from "@zorgo/backend/messaging";
import { log } from "./logger";

/**
 * Fire-and-forget notification to the agent service, via the durable AGENT_EVENTS queue.
 * Never throws — failures are logged so calling code (webhooks, charges) is unaffected.
 */
export function notifyZorgoEvent(
	eventName: ZorgoEventName,
	franchiseId: number,
	payload: Record<string, unknown> = {},
	locationId?: number,
): void {
	void emitAgentEvent({ eventName, franchiseId, locationId, payload }).catch(
		(err: Error) => {
			log.error(
				err,
				`[notifyZorgoEvent] Failed to enqueue "${eventName}" for franchise ${franchiseId}`,
			);
		},
	);
}
