import express from "express";
import { MetricRequest } from "@zorgo/universal/interfaces";
import { fetchMetric } from "../../lib/utils";
import { Pool } from "pg";
const router = express.Router();
// Create pool lazily - don't connect until first use
let pool: Pool | null = null;

function getPool(): Pool {
  if (!pool) {

    if (!process.env.POSTGRES_PASSWORD || process.env.POSTGRES_PASSWORD === "") {
      throw new Error("POSTGRES_PASSWORD is not set");
    }

    pool = new Pool({
      connectionString:
        "postgresql://postgres.dhnpoxorllfdobwftkyb:" + process.env.POSTGRES_PASSWORD + "@aws-0-us-east-1.pooler.supabase.com:6543/postgres",
    });

    // Handle connection errors
    pool.on("error", (err) => {
      console.error("Unexpected error on idle client", err);
    });
  }
  return pool;
}

// Health check for this specific route
router.get("/health", (req, res) => {
  res.json({
    status: "healthy",
    service: "send-receipt",
    timestamp: new Date().toISOString(),
  });
});

router.post("/", async (req, res) => {
  // CORS handling
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");




  try {
    const { franchiseId, metricId, locationId, startDate, endDate } =
      req.body.request;
    const windowWidth = req.body.windowWidth;
    const request: MetricRequest = {
      franchiseId,
      metricId,
      locationId,
      startDate,
      endDate,
    };

    if (!franchiseId || !metricId || !startDate || !endDate) {
      res
        .status(400)
        .json({ error: "Missing required fields in request body", request });
      return;
    } else {
      const dataPoints = await fetchMetric(request, windowWidth, getPool());
      res.json(dataPoints);
    }
  } catch (error) {
    console.error("Internal metrics error. Try again later. ", error);
    res.status(500).json({ error: "Failed to fetch metrics" });
  }
});

export default router;
