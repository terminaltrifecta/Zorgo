import express from "express";
const router = express.Router();
import { hashAndroidId } from "@zorgo/universal/utils/hashAndroidId";

import { getToken, isDeviceActive } from "../../lib/utils";


// Health check for this specific route
router.get("/health", (req, res) => {
    res.json({
        status: "healthy",
        service: "token",
        timestamp: new Date().toISOString(),
    });
});

// auth token endpoint
router.post("/", async (req, res) => {
    // Development CORS
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");


    // step 1. deconstruct body

    const { androidId, hash } = req.body;

    if (!androidId || !hash) {
        res.status(400).json({ error: "androidId and hash are required" });
        return;
    }

    try {
        // step 2. check if device exists and is active
        const isActive = await isDeviceActive(androidId);
        if (!isActive) {
            res.status(401).json({ error: "Device is not active" });
            return;
        }

        // step 3. compare hash. cannot proceed if does not match
        // this prevents ousiders from brute forcing android ids
        // just in case that happens
        const backendHash = hashAndroidId(androidId);
        if (backendHash !== hash) {
            res.status(401).json({ error: "Hash mismatch" });
            return;
        }

        // step 4. generate session token for this user. this will
        // set the supabase session on the client
        const session = await getToken(androidId);

        // return
        res.status(200).json(session);
    } catch (error: any) {
        console.error("Failed to issue POS device token", error);
        res.status(500).json({
            error: "Failed to issue token",
            details: error?.message ?? "unknown error",
        });
    }
});

// OPTIONS handler for CORS
router.options("/", (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.status(200).end();
});

export default router;
