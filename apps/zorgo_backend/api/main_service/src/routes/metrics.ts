import express from "express";
import { Pool } from "pg";
import { MetricRequestSchema, MetricResponseSchema } from "@zorgo/universal";
import { metricsDispatcher } from "../metrics/dispatcher";

const router = express.Router();
let pool: Pool | null = null;

function getPool(): Pool {
  if (!pool) {
    if (!process.env.POSTGRES_PASSWORD || process.env.POSTGRES_PASSWORD === "") {
      throw new Error("POSTGRES_PASSWORD is not set");
    }
    pool = new Pool({
      connectionString:
        "postgresql://postgres.dhnpoxorllfdobwftkyb:" +
        process.env.POSTGRES_PASSWORD +
        "@aws-0-us-east-1.pooler.supabase.com:6543/postgres",
    });
    pool.on("error", (err) => {
      console.error("Unexpected error on idle client", err);
    });
  }
  return pool;
}

router.get("/health", (req, res) => {
  res.json({
    status: "healthy",
    service: "metrics",
    timestamp: new Date().toISOString(),
  });
});

router.post("/", async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  try {
    const body = {
      ...req.body.request,
      windowWidth: req.body.windowWidth,
      groupSize: req.body.groupSize,
    };
    const parsed = MetricRequestSchema.safeParse(body);

    if (!parsed.success) {
      res.status(400).json({
        error: "Invalid request",
        details: parsed.error.flatten(),
      });
      return;
    }

    const params = parsed.data;
    const handler = metricsDispatcher[params.metricId];
    const raw = await handler(params, getPool());
    const responseParse = MetricResponseSchema.safeParse(raw);
    if (!responseParse.success) {
      console.error("Metrics response validation failed", responseParse.error.flatten());
      res.status(500).json({ error: "Failed to fetch metrics" });
      return;
    }
    res.json(responseParse.data);
  } catch (error) {
    console.error("Internal metrics error. Try again later.", error);
    res.status(500).json({ error: "Failed to fetch metrics" });
  }
});

export default router;
