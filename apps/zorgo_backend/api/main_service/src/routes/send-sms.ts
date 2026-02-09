import express from "express";
import { sendFranchiseSms, validateMessageCost } from "../../lib/sms";

const router = express.Router();

// Health check for this route
router.get("/health", (req, res) => {
  res.json({
    status: "healthy",
    service: "send-sms",
    timestamp: new Date().toISOString(),
  });
});

// Preview message cost without sending
router.post("/preview", (req, res) => {
  const { message } = req.body;

  if (!message) {
    res.status(400).json({ error: "Missing 'message' in request body" });
    return;
  }

  const costCheck = validateMessageCost(message);
  res.json({
    ...costCheck,
    segments: Math.ceil(costCheck.charCount / costCheck.limit) || 1,
  });
});

// Send SMS endpoint
router.post("/", async (req, res) => {
  try {
    const { franchiseId, phone, message, force } = req.body;

    // Validate required fields
    if (franchiseId === undefined || !phone || !message) {
      res.status(400).json({
        error: "Missing required fields",
        required: ["franchiseId", "phone", "message"],
      });
      return;
    }

    // Validate franchiseId is a number
    const parsedFranchiseId = Number(franchiseId);
    if (isNaN(parsedFranchiseId)) {
      res.status(400).json({ error: "franchiseId must be a number" });
      return;
    }

    // Basic phone validation (E.164 format)
    if (!phone.startsWith("+") || phone.length < 10) {
      res.status(400).json({
        error: "Invalid phone format. Use E.164 format (e.g., +15551234567)",
      });
      return;
    }

    const result = await sendFranchiseSms({
      franchiseId: parsedFranchiseId,
      to: phone,
      body: message,
      force: force === true,
    });

    if (!result.success) {
      // Return 422 for cost safety blocks, 500 for actual errors
      const isCostBlock = result.error?.startsWith("COST_SAFETY");
      res.status(isCostBlock ? 422 : 500).json({
        error: result.error,
        costInfo: result.costInfo,
      });
      return;
    }

    res.json({
      success: true,
      sid: result.sid,
      status: result.status,
      costInfo: result.costInfo,
    });
  } catch (error: any) {
    console.error("[send-sms] Unexpected error:", error.message);
    res.status(500).json({ error: "Failed to send SMS", details: error.message });
  }
});

export default router;
