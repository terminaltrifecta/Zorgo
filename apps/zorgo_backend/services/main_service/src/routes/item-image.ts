import { Hono } from "hono";
import { randomUUID } from "crypto";
import { getBoss, MessagingQueues as Queues } from "@zorgo/backend/messaging";
import { supabase } from "../../lib/clients";
import { log } from "../server";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

const STAGING_BUCKET = "product-images";
const MAX_FILE_SIZE = 15 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

app.post("/:baseItemId", async (c) => {
	const baseItemId = c.req.param("baseItemId");
	if (!baseItemId || Number.isNaN(Number(baseItemId))) {
		return c.json({ error: "Invalid or missing baseItemId" }, 400);
	}

	const body = await c.req.parseBody();
	const file = body["file"] as File | undefined;

	if (!file || !(file instanceof File)) {
		return c.json({ error: "No file uploaded. Expected field name 'file'" }, 400);
	}
	if (!ALLOWED_TYPES.includes(file.type)) {
		return c.json({ error: "Only JPEG, PNG, and WebP images are allowed" }, 400);
	}
	if (file.size > MAX_FILE_SIZE) {
		return c.json({ error: "File too large (max 15MB)" }, 400);
	}

	const numericBaseItemId = Number(baseItemId);
	const ext = file.name.split(".").pop() || "png";
	const stagingPath = `staging/${randomUUID()}.${ext}`;

	const { error: uploadError } = await supabase.storage
		.from(STAGING_BUCKET)
		.upload(stagingPath, Buffer.from(await file.arrayBuffer()), {
			contentType: file.type,
			upsert: false,
		});

	if (uploadError) {
		log.error({ uploadError }, "[ITEM_IMAGE] Failed to upload to staging");
		return c.json({ error: "Failed to stage image for processing" }, 500);
	}

	const boss = await getBoss();
	const jobId = await boss.send(Queues.IMAGE_PROCESSING, {
		baseItemId: numericBaseItemId,
		stagingPath,
		originalFilename: file.name,
	});

	log.info({ jobId, baseItemId: numericBaseItemId, stagingPath }, "[ITEM_IMAGE] Enqueued image processing job");

	return c.json({ status: "queued", jobId, baseItemId: numericBaseItemId }, 202);
});

export default app;
