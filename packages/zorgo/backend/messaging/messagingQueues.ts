export const MessagingQueues = {
	IMAGE_PROCESSING: "image-processing",
	RUN_FANOUT: "personal-marketer-fanout",
	OUTBOUND_SMS: "outbound-sms",
	VECTOR_EMBEDDING_USER_UPDATE: "vector-embedding-user-update",
	VECTOR_EMBEDDING_FOOD_UPDATE: "vector-embedding-food-update",
	SCHEDULED_ORDER_TRANSITION: "scheduled-order-transition",
} as const;

export type MessagingQueueName = (typeof MessagingQueues)[keyof typeof MessagingQueues];

export const ALL_MESSAGING_QUEUES: MessagingQueueName[] =
	Object.values(MessagingQueues);
