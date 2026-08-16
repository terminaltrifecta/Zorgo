import { Hono } from "hono";
import { randomUUID } from "crypto";
import { getBoss, MessagingQueues as Queues } from "@zorgo/backend/messaging";
import { menuItemNameToSlug } from "@zorgo";
import { supabase } from "../../lib/clients";
import { log } from "../server";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

const PRODUCT_IMAGES_BUCKET = "product-images";
const MAX_FILE_SIZE = 15 * 1024 * 1024;

// The stored key's extension comes from the content type, never the uploaded
// filename — a ".jpeg"/".JPG"/extensionless upload would otherwise produce keys
// that disagree with the bytes.
const EXT_BY_TYPE: Record<string, string> = {
	"image/jpeg": "jpg",
	"image/png": "png",
	"image/webp": "webp",
};
const ALLOWED_TYPES = Object.keys(EXT_BY_TYPE);

/** Storage key for an unprocessed upload. `now` is injected so it is testable. */
export function rawImagePath(
	baseItemId: number,
	alias: string,
	contentType: string,
	now: Date = new Date(),
): string {
	const stamp = now.toISOString().replace(/[-:T]/g, "").slice(0, 14);
	return `base_items/${baseItemId}/raw/${stamp}-${menuItemNameToSlug(alias)}.${EXT_BY_TYPE[contentType]}`;
}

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
	const stagingPath = `staging/${randomUUID()}.${EXT_BY_TYPE[file.type]}`;

	// Which base_item_images row the result belongs to. Omitted by callers that
	// have no row yet (the worker then creates one); sent by callers reprocessing
	// an image uploaded through /raw, so the worker updates that exact row instead
	// of guessing at the item's first one.
	const rawImageId = body["imageId"];
	const imageId = rawImageId ? Number(rawImageId) : undefined;
	if (imageId !== undefined && Number.isNaN(imageId)) {
		return c.json({ error: "Invalid imageId" }, 400);
	}

	const { error: uploadError } = await supabase.storage
		.from(PRODUCT_IMAGES_BUCKET)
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
		imageId,
	});

	log.info({ jobId, baseItemId: numericBaseItemId, stagingPath }, "[ITEM_IMAGE] Enqueued image processing job");

	return c.json({ status: "queued", jobId, baseItemId: numericBaseItemId }, 202);
});

app.post("/:baseItemId/raw", async (c) => {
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
	const { data: baseItem } = await supabase
		.from("base_items")
		.select("name")
		.eq("base_item_id", numericBaseItemId)
		.single();

	if (!baseItem) {
		return c.json({ error: "Base item not found" }, 404);
	}

	const alias = (body["alias"] as string) || baseItem.name;
	const rawPath = rawImagePath(numericBaseItemId, alias, file.type);

	const { error: uploadError } = await supabase.storage
		.from(PRODUCT_IMAGES_BUCKET)
		.upload(rawPath, Buffer.from(await file.arrayBuffer()), {
			contentType: file.type,
			upsert: true,
		});

	if (uploadError) {
		log.error({ uploadError }, "[ITEM_IMAGE] Failed to upload raw image");
		return c.json({ error: "Failed to upload image" }, 500);
	}

	const { data: image, error: insertError } = await supabase
		.from("base_item_images")
		.insert({ base_item_id: numericBaseItemId, alias, raw_path: rawPath })
		.select()
		.single();

	if (insertError) {
		log.error({ insertError }, "[ITEM_IMAGE] Failed to record raw image");
		return c.json({ error: "Failed to record image" }, 500);
	}

	return c.json(image, 201);
});

export default app;
