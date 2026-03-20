import type { Job } from "pg-boss";
import axios from "axios";
import FormData from "form-data";
import { getBoss } from "../queue/boss";
import { QUEUE_IMAGE_PROCESSING } from "../config";
import { supabase } from "../../../lib/clients";
import { setBaseItemImagePath } from "../../../lib/utils";

interface ImageProcessingJob {
  baseItemId: number;
  stagingPath: string;
  originalFilename: string;
}

const STAGING_BUCKET = "product-images";

export async function registerImageProcessingWorker() {
  const boss = await getBoss();

  boss.work<ImageProcessingJob>(
    QUEUE_IMAGE_PROCESSING,
    async (jobs: Job[]) => {
      for (const job of jobs) {
        await handleImageProcessing(job.data as ImageProcessingJob);
      }
    }
  );

  console.log("[IMAGE_WORKER] Registered image processing worker");
}

async function handleImageProcessing(payload: ImageProcessingJob) {
  const { baseItemId, stagingPath, originalFilename } = payload;

  console.log(`[IMAGE_WORKER] Processing image for base_item ${baseItemId}`);
  console.log(`  Staging path: ${stagingPath}`);

  const { data: fileData, error: downloadError } = await supabase.storage
    .from(STAGING_BUCKET)
    .download(stagingPath);

  if (downloadError || !fileData) {
    throw new Error(
      `Failed to download staging image: ${downloadError?.message || "No data returned"}`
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
    }
  );

  const { bucket, path } = mlResponse.data ?? {};

  if (!bucket || !path) {
    throw new Error(
      `ML API did not return bucket/path: ${JSON.stringify(mlResponse.data)}`
    );
  }

  await setBaseItemImagePath(baseItemId, path);

  const unprocessedPath = `base_items/${baseItemId}/unprocessed.png`;
  const { error: copyError } = await supabase.storage
    .from(STAGING_BUCKET)
    .upload(unprocessedPath, buffer, {
      contentType: "image/png",
      upsert: true,
    });

  if (copyError) {
    console.warn("[IMAGE_WORKER] Failed to preserve raw image", {
      unprocessedPath,
      error: copyError.message,
    });
  } else {
    console.log("[IMAGE_WORKER] Preserved raw image", { unprocessedPath });
  }

  const { error: deleteError } = await supabase.storage
    .from(STAGING_BUCKET)
    .remove([stagingPath]);

  if (deleteError) {
    console.warn("[IMAGE_WORKER] Failed to clean up staging file", {
      stagingPath,
      error: deleteError.message,
    });
  }

  console.log(`[IMAGE_WORKER] Completed image processing for base_item ${baseItemId}`);
  console.log(`  Final path: ${path}`);
}
