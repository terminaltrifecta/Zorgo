import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import {
	HealthRowSchema,
	PosCheckDefs,
	KioskCheckDefs,
	KdsCheckDefs,
	deriveHealthStatus,
} from "@zorgo";
import type { HealthRow, HealthPlatform } from "@zorgo";
import { events } from "@zorgo/backend/log";
import type { AppEnv } from "../middleware/auth";
import { supabase } from "../../lib/clients";
import { event } from "../server";

type CheckMap = Record<string, { healthy: boolean }>;

const DEFS: Record<HealthPlatform, Record<string, { severity: "critical" | "warning" }>> = {
	pos:              PosCheckDefs,
	kiosk:            KioskCheckDefs,
	kitchen_display:  KdsCheckDefs,
};

const app = new Hono<AppEnv>();

app.post("/", zValidator("json", HealthRowSchema), async (c) => {
	const body   = c.req.valid("json");
	const auth   = c.get("auth");

	if (!auth?.deviceId) return c.json({ error: "Unauthorized" }, 401);
	if (auth.platform !== body.platform) return c.json({ error: "Platform mismatch" }, 403);

	const deviceId = auth.deviceId;
	const now      = new Date().toISOString();
	const checks   = body.checks as CheckMap;
	const status   = deriveHealthStatus(DEFS[body.platform], checks);

	const { data: prev } = await supabase
		.from("health")
		.select("status, checks")
		.eq("device_id", deviceId)
		.single();

	const { data: upserted, error: upsertError } = await supabase
		.from("health")
		.upsert({ device_id: deviceId, platform: body.platform, status, checks: body.checks, last_heartbeat_at: now, updated_at: now })
		.select()
		.single();

	if (upsertError) return c.json({ error: upsertError.message }, 500);

	if (prev) {
		if (prev.status !== status) {
			const emit = status === "unhealthy" ? event.error : status === "degraded" ? event.warn : event.info;
			emit(events.device.status_changed, { from: prev.status, to: status, reason: null });
		}

		const prevChecks = (prev.checks ?? {}) as CheckMap;
		for (const key of Object.keys(checks)) {
			const was = prevChecks[key]?.healthy;
			const now = checks[key]?.healthy;
			if (was === true  && now === false) event.warn(events.device.check_failed,    { check_key: key, reason: "Heartbeat reported unhealthy" });
			if (was === false && now === true)  event.info(events.device.check_recovered, { check_key: key });
		}
	}

	return c.json({ data: upserted as HealthRow });
});

export default app;
