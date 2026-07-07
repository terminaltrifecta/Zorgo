import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { Queue } from "bullmq";
import { HealthRowSchema, deriveHealthStatus, deriveHealthStates } from "@zorgo";
import type { HealthRow, HealthPlatform, CheckSeverity } from "@zorgo";
import { device } from "@zorgo/backend/log";
import type { AppEnv } from "../middleware/auth";
import { supabase, redis } from "../../lib/clients";
import { cached } from "../../lib/cache";
import { event } from "../server";

type CheckMap = Record<string, { healthy: boolean }>;
type Overrides = Record<string, CheckSeverity>;

const app = new Hono<AppEnv>();

// Dead man's switch: a delayed "offline" job, re-armed on every heartbeat. If a device
// goes silent for LIVENESS_DELAY_MS (2× the 10-min POS beat), the job fires and the
// liveness worker flips it offline. Re-arming means it never fires while a device is alive.
const livenessQueue = new Queue("device-liveness", {
	connection: { url: process.env.REDIS_URL! },
});
const LIVENESS_DELAY_MS = 20 * 60 * 1000; // keep in sync with deviceLivenessWorker.ts

// Resolve a device's home franchise/location from its binding (devices → locations),
// never from the client. Only hit until the health row has been stamped.
async function resolveDeviceScope(
	deviceId: number,
): Promise<{ franchise_id: number | null; location_id: number | null }> {
	const { data } = await supabase
		.from("devices")
		.select("location_id, locations(franchise_id)")
		.eq("device_id", deviceId)
		.maybeSingle();
	const location = (data?.locations ?? null) as {
		franchise_id: number | null;
	} | null;
	return {
		location_id: data?.location_id ?? null,
		franchise_id: location?.franchise_id ?? null,
	};
}

app.post("/", zValidator("json", HealthRowSchema), async (c) => {
	const body = c.req.valid("json");
	const auth = c.get("auth");

	if (!auth?.deviceId) return c.json({ error: "Unauthorized" }, 401);
	if (auth.platform !== body.platform)
		return c.json({ error: "Platform mismatch" }, 403);

	const deviceId = auth.deviceId;
	const now = new Date().toISOString();
	const checks = body.checks as CheckMap;

	const [overrides, scope, { data: prev }] = await Promise.all([
		cached<Overrides>(`health:overrides:${deviceId}`, 60, async () => {
			const { data } = await supabase
				.from("health")
				.select("check_overrides")
				.eq("device_id", deviceId)
				.maybeSingle();
			return (data?.check_overrides ?? {}) as Overrides;
		}),
		cached<{ franchise_id: number | null; location_id: number | null }>(
			`health:scope:${deviceId}`,
			86400,
			() => resolveDeviceScope(deviceId),
		),
		supabase
			.from("health")
			.select("status, checks, updated_at")
			.eq("device_id", deviceId)
			.maybeSingle(),
	]);

	const status = deriveHealthStatus(body.platform, checks, overrides);

	// device_id is already stamped by the auth middleware; add scope so transition events are franchise-filterable.
	event.context({
		franchise_id: scope.franchise_id,
		location_id: scope.location_id,
	});

	// check_overrides intentionally omitted → preserved on the conflict update (device is not its authority).
	const { data: upserted, error: upsertError } = await supabase
		.from("health")
		.upsert({
			device_id: deviceId,
			platform: body.platform,
			status,
			checks: body.checks,
			last_heartbeat_at: now, // "last checked" — bumps every beat
			// updated_at = "status unchanged since": bump only on a status change, so the
			// portal reads healthy/down duration off it. First insert (no prev) → now.
			updated_at: prev && prev.status === status ? prev.updated_at : now,
			franchise_id: scope.franchise_id,
			location_id: scope.location_id,
		})
		.select()
		.single();

	if (upsertError) return c.json({ error: upsertError.message }, 500);

	// Push the offline deadline back; a Redis hiccup must not fail the heartbeat.
	const jobId = `deadman_${deviceId}`;
	const existing = await livenessQueue.getJob(jobId);
	if (existing) await existing.changeDelay(LIVENESS_DELAY_MS);
	else
		await livenessQueue.add(
			"offline",
			{ deviceId },
			{
				jobId,
				delay: LIVENESS_DELAY_MS,
				removeOnComplete: true,
				removeOnFail: true,
			},
		);

	if (!prev) {
		event.info(device.status_changed, { from: null, to: status, reason: "first heartbeat" });
	} else {
		if (prev.status !== status) {
			const emit =
				status === "unhealthy"
					? event.error
					: status === "degraded"
						? event.warn
						: event.info;
			emit(device.status_changed, {
				from: prev.status,
				to: status,
				reason: null,
			});
		}

		const prevChecks = (prev.checks ?? {}) as CheckMap;
		for (const key of Object.keys(checks)) {
			const was = prevChecks[key]?.healthy;
			const isNow = checks[key]?.healthy;
			if (was === true && isNow === false)
				event.warn(device.check_failed, {
					check_key: key,
					reason: "Heartbeat reported unhealthy",
				});
			if (was === false && isNow === true)
				event.info(device.check_recovered, { check_key: key });
		}
	}

	return c.json({ data: upserted as HealthRow });
});

// Dashboard-only: read the full health row for one device (snapshot for the portal
// detail page — status, checks + per-check detail, overrides, last heartbeat).
app.get(
	"/:deviceId",
	zValidator(
		"param",
		z.object({ deviceId: z.coerce.number().int().positive() }),
	),
	async (c) => {
		const { deviceId } = c.req.valid("param");

		const auth = c.get("auth");
		if (auth?.type !== "dashboard")
			return c.json({ error: "Unauthorized" }, 401);

		const { data: row, error } = await supabase
			.from("health")
			.select()
			.eq("device_id", deviceId)
			.maybeSingle();
		if (error) return c.json({ error: error.message }, 500);
		if (!row) return c.json({ error: "Device health not found" }, 404);

		const health = row as HealthRow;
		return c.json({
			data: {
				...health,
				states: deriveHealthStates(
					health.platform,
					health.checks as CheckMap,
					health.check_overrides,
				),
			},
		});
	},
);

// Dashboard-only: set or clear one check's severity override for a device.
// severity: null clears the override (revert to the registry default). Status is
// recomputed immediately so the override lands without waiting for the next beat.

app.patch(
	"/:deviceId/overrides",
	zValidator(
		"json",
		z.object({
			check_key: z.string().min(1),
			severity: z.enum(["critical", "warning", "info"]).nullable(),
			deviceId: z.coerce.number().int().positive(),
		}),
	),
	async (c) => {
		const auth = c.get("auth");
		if (auth?.type !== "dashboard")
			return c.json({ error: "Unauthorized" }, 401);

		const { check_key, severity, deviceId } = c.req.valid("json");

		const { data: row } = await supabase
			.from("health")
			.select("platform, checks, check_overrides, status, updated_at")
			.eq("device_id", deviceId)
			.maybeSingle();
		if (!row) return c.json({ error: "Device health not found" }, 404);

		const overrides = { ...(row.check_overrides as Overrides) };
		if (severity === null) delete overrides[check_key];
		else overrides[check_key] = severity;

		const status = deriveHealthStatus(
			row.platform,
			(row.checks ?? {}) as CheckMap,
			overrides,
		);

		const { data: updated, error } = await supabase
			.from("health")
			.update({
				check_overrides: overrides,
				status,
				// same sticky rule as the heartbeat: only move updated_at if the override flipped status.
				updated_at: row.status === status ? row.updated_at : new Date().toISOString(),
			})
			.eq("device_id", deviceId)
			.select()
			.maybeSingle();

		if (error) return c.json({ error: error.message }, 500);

		await redis.del(`health:overrides:${deviceId}`);

		// Return the full row + states (same shape as GET) so the client updates its snapshot from one response.
		const health = updated as HealthRow;
		return c.json({
			data: {
				...health,
				states: deriveHealthStates(
					health.platform,
					health.checks as CheckMap,
					health.check_overrides,
				),
			},
		});
	},
);

export default app;
