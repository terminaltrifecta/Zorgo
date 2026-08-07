import { getBoss } from "./boss";
import { MessagingQueues } from "./messagingQueues";

/** Payload enqueued on AGENT_EVENTS — agent_service resolves which skills care. */
export interface AgentEventJob {
	eventName: string;
	franchiseId: number;
	locationId?: number;
	payload: Record<string, unknown>;
}

const DEDUPE_SECONDS = 60 * 60;

export async function emitAgentEvent(job: AgentEventJob): Promise<void> {
	const boss = await getBoss();

	// ponytail: order_id is the only dedupe identity we have. singletonSeconds is a debounce
	// window, not idempotency — a key on anything coarser (franchiseId) would drop real events
	// like inventory.stock_changed. No key ⇒ no debounce ⇒ at-least-once.
	const dedupe =
		typeof job.payload.order_id === "number"
			? {
					singletonKey: `${job.eventName}:${job.payload.order_id}`,
					singletonSeconds: DEDUPE_SECONDS,
				}
			: {};

	await boss.send(MessagingQueues.AGENT_EVENTS, job, {
		retryLimit: 3,
		retryBackoff: true,
		...dedupe,
	});
}
