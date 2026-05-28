import { getBoss } from "@zorgo/backend/messaging";
import { QUEUE_SERVING_SIZE_INIT } from "./config";
import type { ServingSizeInitJob } from "./types";

export async function enqueueServingSizeInit(
	payload: ServingSizeInitJob,
): Promise<string | null> {
	const boss = await getBoss();
	await boss.createQueue(QUEUE_SERVING_SIZE_INIT);
	const jobId = await boss.send(QUEUE_SERVING_SIZE_INIT, payload);
	console.log(
		`[INVENTORY] Enqueued serving-size-init for component ${payload.componentId} (${payload.componentName}), jobId: ${jobId}`,
	);
	return jobId;
}
