import type { Place } from "../../universal";

/** Payload enqueued for the sales research worker (ELIGIBILITY_RESEARCH), one per place. */
export interface EligibilityResearchJob {
	place: Place;
	batchId: string;
	assignedRep: string;
	userId: string;
	franchiseId: number | null;
}

export const MessagingQueues = {
	IMAGE_PROCESSING: "image-processing",
	RUN_FANOUT: "personal-marketer-fanout",
	OUTBOUND_SMS: "outbound-sms",
	VECTOR_EMBEDDING_USER_UPDATE: "vector-embedding-user-update",
	VECTOR_EMBEDDING_FOOD_UPDATE: "vector-embedding-food-update",
	SCHEDULED_ORDER_TRANSITION: "scheduled-order-transition",
	ELIGIBILITY_RESEARCH: "eligibility-research",
	AGENT_EVENTS: "agent-events",
} as const;

export type MessagingQueueName = (typeof MessagingQueues)[keyof typeof MessagingQueues];

export const ALL_MESSAGING_QUEUES: MessagingQueueName[] =
	Object.values(MessagingQueues);
