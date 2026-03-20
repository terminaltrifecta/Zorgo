import express from "express";
import multer from "multer";
import { randomUUID } from "crypto";
import type { Request, Response } from "express";

import { supabase } from "../../lib/clients";
import { getBoss } from "../messaging/queue/boss";
import { QUEUE_IMAGE_PROCESSING } from "../messaging/config";

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    allowed.includes(file.mimetype) ? cb(null, true) : cb(new Error("Only JPEG, PNG, and WebP images are allowed"));
  },
});

const STAGING_BUCKET = "product-images";

router.post(
  "/:baseItemId",
  upload.single("file") as any,
  async (req: Request, res: Response) => {
    const { baseItemId } = req.params;

    if (!baseItemId || Number.isNaN(Number(baseItemId))) {
      return res.status(400).json({ error: "Invalid or missing baseItemId" });
    }

    const file = (req as any).file as
      | { buffer: Buffer; originalname: string; mimetype: string }
      | undefined;
    if (!file) {
      return res.status(400).json({ error: "No file uploaded. Expected field name 'file'" });
    }

    try {
      const numericBaseItemId = Number(baseItemId);
      const ext = file.originalname.split(".").pop() || "png";
      const stagingPath = `staging/${randomUUID()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from(STAGING_BUCKET)
        .upload(stagingPath, file.buffer, {
          contentType: file.mimetype,
          upsert: false,
        });

      if (uploadError) {
        console.error("[ITEM_IMAGE] Failed to upload to staging", uploadError);
        return res.status(500).json({ error: "Failed to stage image for processing" });
      }

      const boss = await getBoss();
      const jobId = await boss.send(QUEUE_IMAGE_PROCESSING, {
        baseItemId: numericBaseItemId,
        stagingPath,
        originalFilename: file.originalname,
      });

      console.log("[ITEM_IMAGE] Enqueued image processing job", {
        jobId,
        baseItemId: numericBaseItemId,
        stagingPath,
      });

      return res.status(202).json({
        status: "queued",
        jobId,
        baseItemId: numericBaseItemId,
      });
    } catch (error: any) {
      console.error("[ITEM_IMAGE] Failed to enqueue image processing", {
        error: error?.message || error,
      });
      return res.status(500).json({
        error: "Failed to queue image for processing",
        message: error?.message || String(error),
      });
    }
  }
);

export default router;
