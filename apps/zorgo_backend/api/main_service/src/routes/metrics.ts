import express from "express";
import { Pool } from "pg";
import {
  MetricRequestSchema,
  MetricResponseSchema,
  DEVELOPER_METRIC_IDS,
  isDeveloperEmail,
} from "@zorgo/universal";
import { metricsDispatcher } from "../metrics/dispatcher";
import { supabase } from "../../lib/clients";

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

const router = express.Router();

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

    if (DEVELOPER_METRIC_IDS.has(params.metricId)) {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith("Bearer ")) {
        res.status(403).json({ error: "Developer metrics require authentication" });
        return;
      }
      const token = authHeader.slice(7);
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser(token);
      if (userError || !user?.email) {
        res.status(403).json({ error: "Invalid or expired token" });
        return;
      }
      if (!isDeveloperEmail(user.email)) {
        res.status(403).json({ error: "Access denied to developer metrics" });
        return;
      }
    }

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
