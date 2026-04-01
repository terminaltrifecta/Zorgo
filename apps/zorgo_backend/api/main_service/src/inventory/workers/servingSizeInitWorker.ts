import type { Job } from "pg-boss";
import { getBoss } from "../../messaging/queue/boss";
import { QUEUE_SERVING_SIZE_INIT } from "../config";
import type { ServingSizeInitJob } from "../types";
import { estimateServingSizes } from "../ai";
import { supabase } from "../../../lib/clients";

export async function registerServingSizeInitWorker() {
	const boss = await getBoss();
	await boss.createQueue(QUEUE_SERVING_SIZE_INIT);

	boss.work<ServingSizeInitJob>(
		QUEUE_SERVING_SIZE_INIT,
		async (jobs: Job[]) => {
			for (const job of jobs) {
				await handleServingSizeInit(job.data as ServingSizeInitJob);
			}
		},
	);

	console.log("[INVENTORY] Serving size init worker registered.");
}

async function handleServingSizeInit(payload: ServingSizeInitJob) {
	const { componentId, componentName, ingredients } = payload;

	console.log(
		`[INVENTORY] Processing serving-size-init for "${componentName}" (${ingredients.length} ingredients)`,
	);

	const estimates = await estimateServingSizes({
		componentName,
		ingredients,
	});

	for (const est of estimates) {
		const { error: upsertError } = await supabase
			.from("component_ingredients")
			.update({ grams_per_serving: est.grams })
			.eq("component_id", componentId)
			.eq("ingredient_id", est.ingredientId);

		if (upsertError) {
			console.error(
				`[INVENTORY] Failed to update grams_per_serving for component=${componentId}, ingredient=${est.ingredientId}:`,
				upsertError,
			);
			continue;
		}

		const { error: logError } = await supabase
			.from("serving_size_transactions")
			.insert({
				component_id: componentId,
				ingredient_id: est.ingredientId,
				estimated_grams: est.grams,
				confidence_score: null,
				verified: false,
				source: "ai_init",
				notes: `Gemini estimate for "${componentName}"`,
			});

		if (logError) {
			console.error(
				`[INVENTORY] Failed to log serving_size_transaction for component=${componentId}, ingredient=${est.ingredientId}:`,
				logError,
			);
		}
	}

	console.log(
		`[INVENTORY] Completed serving-size-init for "${componentName}": ${estimates.length} estimates written`,
	);
}
