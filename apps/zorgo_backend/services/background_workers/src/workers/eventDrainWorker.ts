import { Worker } from "bullmq";
import { supabase } from "../lib/supabase";

const connection = { url: process.env.REDIS_URL! };

export function registerEventDrainWorker() {
	return new Worker(
		"events",
		async (job) => {
			const { error } = await supabase.from("events").insert(job.data);
			if (error) {
				console.error("[eventDrainWorker] insert failed:", error.message, "data:", JSON.stringify(job.data));
				throw new Error(error.message);
			}
		},
		{ connection, concurrency: 10, drainDelay: 30, stalledInterval: 120_000 },
	);
}
