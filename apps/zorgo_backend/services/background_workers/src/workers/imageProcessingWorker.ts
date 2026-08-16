import type { Job } from "pg-boss";
import axios from "axios";
import FormData from "form-data";
import { getBoss, MessagingQueues as Queues } from "@zorgo/backend/messaging";
import { supabase } from "../lib/supabase";
import { setBaseItemImagePath } from "../lib/baseItemImage";

interface ImageProcessingJob {
	baseItemId: number;
	stagingPath: string;
	originalFilename: string;
	// the base_item_images row this result belongs to. Absent for callers with no
	// row yet; without it the worker can only guess at the item's first image,
	// which is wrong once an item has several.
	imageId?: number;
}

const PRODUCT_IMAGES_BUCKET = "product-images";

export async function registerImageProcessingWorker() {
	const boss = await getBoss();

	await boss.work<ImageProcessingJob>(
		Queues.IMAGE_PROCESSING,
		async (jobs: Job[]) => {
			for (const job of jobs) {
				await handleImageProcessing(job.data as ImageProcessingJob);
			}
		},
	);
}

async function handleImageProcessing(payload: ImageProcessingJob) {
	const { baseItemId, stagingPath, originalFilename, imageId } = payload;

	console.log(`[IMAGE_WORKER] Processing base_item ${baseItemId} from ${stagingPath}`);

	const { data: fileData, error: downloadError } = await supabase.storage
		.from(PRODUCT_IMAGES_BUCKET)
		.download(stagingPath);

	if (downloadError || !fileData) {
		throw new Error(
			`Failed to download staging image: ${downloadError?.message || "No data returned"}`,
		);
	}

	const buffer = Buffer.from(await fileData.arrayBuffer());

	const mlApiBaseUrl = process.env.ML_API_BASE_URL || "http://127.0.0.1:8000";
	const form = new FormData();
	form.append("file", buffer, originalFilename);

	const mlResponse = await axios.post(
		`${mlApiBaseUrl}/api/v1/image/process`,
		form,
		{
			params: { base_item_id: baseItemId },
			headers: form.getHeaders(),
			timeout: 120_000,
		},
	);

	const { bucket, path } = mlResponse.data ?? {};

	if (!bucket || !path) {
		throw new Error(
			`ML API did not return bucket/path: ${JSON.stringify(mlResponse.data)}`,
		);
	}

	const unprocessedPath = `base_items/${baseItemId}/unprocessed.png`;
	const { error: copyError } = await supabase.storage
		.from(PRODUCT_IMAGES_BUCKET)
		.upload(unprocessedPath, buffer, {
			contentType: "image/png",
			upsert: true,
		});

	if (copyError) {
		console.warn("[IMAGE_WORKER] Failed to preserve raw image:", copyError.message);
	}

	await setBaseItemImagePath({
		baseItemId,
		imageId,
		processedPath: path,
		rawPath: copyError ? undefined : unprocessedPath,
	});

	const { error: deleteError } = await supabase.storage
		.from(PRODUCT_IMAGES_BUCKET)
		.remove([stagingPath]);

	if (deleteError) {
		console.warn("[IMAGE_WORKER] Failed to clean up staging file:", deleteError.message);
	}

	console.log(`[IMAGE_WORKER] Completed base_item ${baseItemId} -> ${path}`);
}
