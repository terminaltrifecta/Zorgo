export const Queues = {
	BIG_BLASTS: "big-blasts",
	INDIVIDUAL_SMS: "individual-sms",
	PERSONAL_MARKETER: "personal-marketer-daily",
	IMAGE_PROCESSING: "image-processing",
} as const;

export type QueueName = (typeof Queues)[keyof typeof Queues];

export const ALL_QUEUES: QueueName[] = Object.values(Queues);
