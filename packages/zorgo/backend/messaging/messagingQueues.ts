export const MessagingQueues = {
	IMAGE_PROCESSING: "image-processing",
	RUN_FANOUT: "personal-marketer-fanout",
	OUTBOUND_SMS: "outbound-sms",
} as const;

export type MessagingQueueName = (typeof MessagingQueues)[keyof typeof MessagingQueues];

export const ALL_MESSAGING_QUEUES: MessagingQueueName[] =
	Object.values(MessagingQueues);
