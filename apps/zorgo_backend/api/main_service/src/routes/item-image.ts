import express from "express";
import axios from "axios";
import multer from "multer";
import FormData from "form-data";
import type { Request, Response } from "express";

import { setMenuItemImagePath } from "../../lib/utils";

const router = express.Router();

// Configure multer to store file in memory so we can forward bytes to the Python ML API
const upload = multer({ storage: multer.memoryStorage() });

/**
 * POST /item-image/:itemId
 *
 * High-level flow:
 * 1. Accept an image file upload for a given itemId.
 * 2. Forward the image to the Python ML API `/api/v1/image/process` endpoint.
 * 3. Receive the processed image info (bucket + storage path).
 * 4. Store the image path on the `items` table via setMenuItemImagePath.
 * 5. Return the storage info to the caller.
 */
router.post(
  "/:itemId",
  upload.single("file") as any,
  async (req: Request, res: Response) => {
  const { itemId } = req.params;

  if (!itemId || Number.isNaN(Number(itemId))) {
    return res.status(400).json({ error: "Invalid or missing itemId in path" });
  }

  const file = (req as any).file as { buffer: Buffer; originalname: string } | undefined;
  if (!file) {
    return res.status(400).json({ error: "No file uploaded. Expected field name 'file'" });
  }

  try {
    const numericItemId = Number(itemId);

    // Call Python ML API to process the image. The ML API is responsible for
    // uploading the processed image to Supabase Storage and returning bucket/path.
    const mlApiBaseUrl = process.env.ML_API_BASE_URL || "http://127.0.0.1:8000";

    // Build a proper multipart/form-data payload for FastAPI's UploadFile
    const form = new FormData();
    form.append("file", file.buffer, file.originalname);

    const mlResponse = await axios.post(
      `${mlApiBaseUrl}/api/v1/image/process`,
      form,
      {
        params: { item_id: numericItemId },
        headers: form.getHeaders(),
      }
    );

    const { bucket, path } = mlResponse.data ?? {};

    if (!bucket || !path) {
      console.error("[ITEM_IMAGE] ML API did not return bucket/path", {
        data: mlResponse.data,
      });
      return res.status(502).json({
        error: "Image processing service did not return storage information",
        details: mlResponse.data,
      });
    }

    // Optionally, assert a canonical path in DB using our helper. We trust the
    // ML API to have actually uploaded to this path in the given bucket.
    await setMenuItemImagePath(numericItemId, path);

    return res.status(201).json({
      status: "ok",
      itemId: numericItemId,
      bucket,
      path,
    });
  } catch (error: any) {
    console.error("[ITEM_IMAGE] Failed to process/upload item image", {
      error: error?.message || error,
    });

    if (axios.isAxiosError(error)) {
      return res.status(502).json({
        error: "Failed to call image processing service",
        details: error.response?.data || error.message,
      });
    }

    return res.status(500).json({
      error: "Unexpected error while processing item image",
      message: error?.message || String(error),
    });
  }
});

export default router;
