import { Queue } from "bullmq";

const connection = { url: process.env.REDIS_URL! };

export const REQUEST_QUEUE = "agent-requests";

export const requestQueue = new Queue(REQUEST_QUEUE, {
	connection,
	defaultJobOptions: {
		removeOnComplete: { age: 3600 },
		removeOnFail: { age: 86400 },
	},
});
