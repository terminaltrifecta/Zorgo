export const MessagingQueues = {
	BIG_BLASTS: "big-blasts",
	INDIVIDUAL_SMS: "individual-sms",
	IMAGE_PROCESSING: "image-processing",
} as const;

export type MessagingQueueName = (typeof MessagingQueues)[keyof typeof MessagingQueues];

export const ALL_MESSAGING_QUEUES: MessagingQueueName[] =
	Object.values(MessagingQueues);
