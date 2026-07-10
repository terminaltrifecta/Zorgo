import { z } from "zod";

// ── Check definition (static registry metadata) ───────────────────────────────
// severity: critical → device unhealthy, warning → degraded, info → ignored.
// Per-device overrides (health.check_overrides) swap a check's severity for one device,
// e.g. a viewing-tablet with no printer overrides printer_connected → "info".

export type CheckSeverity = "critical" | "warning" | "info";

// Health status — single source for the type AND the runtime values (events' status_changed
// enum, the health row, and the portal all derive from these). Distinct from DeviceStore's
// DeviceStatus (auth lifecycle). "offline" is set by the liveness worker, never by deriveHealthStatus.
export const HEALTH_STATUSES = ["healthy", "degraded", "unhealthy", "offline"] as const;
export type HealthStatus = (typeof HEALTH_STATUSES)[number];

type CheckDef<TDetail = unknown> = {
	severity: CheckSeverity;
	detail?: z.ZodType<TDetail>;
};

export function check<T = unknown>(
	severity: CheckSeverity,
	detail?: z.ZodType<T>,
): CheckDef<T> {
	return { severity, detail };
}

// ── Runtime schema builder (private) ─────────────────────────────────────────

function buildChecksSchema<T extends Record<string, CheckDef<any>>>(defs: T) {
	const shape = Object.fromEntries(
		Object.entries(defs).map(([key, def]) => [
			key,
			z.object({
				healthy: z.boolean(),
				detail: (def.detail ?? z.unknown()).optional(),
			}),
		]),
	);
	return z.object(shape) as z.ZodObject<{
		[K in keyof T]: z.ZodObject<{
			healthy: z.ZodBoolean;
			detail: z.ZodOptional<
				T[K] extends CheckDef<infer D> ? z.ZodType<D> : z.ZodUnknown
			>;
		}>;
	}>;
}

// ── Check registry (single source of truth, keyed by platform) ───────────────
// "offline" is NOT a check — derived from last_heartbeat_at staleness server-side.
// Add a check here and severity drives deriveHealthStatus, the POST schema, and the
// portal's checks grid automatically.

export const HealthChecks = {
	pos: {
		authenticated: check("critical"),
		menu_loaded: check("critical"),
		reader_connected: check("critical"),
		printer_connected: check("critical"),
		order_listener: check("critical"),
		battery_healthy: check("warning", z.object({ percentage: z.number() })),
	},
	kiosk: {
		authenticated: check("critical"),
		menu_loaded: check("critical"),
		reader_connected: check("critical"),
		battery_healthy: check("warning", z.object({ percentage: z.number() })),
	},
	kitchen_display: {
		authenticated: check("critical"),
		order_listener: check("critical"),
		battery_healthy: check("warning", z.object({ percentage: z.number() })),
	},
} satisfies Record<string, Record<string, CheckDef>>;

// ── Health row schema (what devices POST) — one arm per platform, built from the registry ──

export const HealthRowSchema = z.discriminatedUnion("platform", [
	z.object({ platform: z.literal("pos"), checks: buildChecksSchema(HealthChecks.pos) }),
	z.object({ platform: z.literal("kiosk"), checks: buildChecksSchema(HealthChecks.kiosk) }),
	z.object({ platform: z.literal("kitchen_display"), checks: buildChecksSchema(HealthChecks.kitchen_display) }),
]);

export type HealthSnapshot = z.infer<typeof HealthRowSchema>;

// Per-platform checks payload types (used by the device collectors).
export type PosChecks = Extract<HealthSnapshot, { platform: "pos" }>["checks"];
export type KioskChecks = Extract<HealthSnapshot, { platform: "kiosk" }>["checks"];
export type KdsChecks = Extract<HealthSnapshot, { platform: "kitchen_display" }>["checks"];

// Server-populated fields present in every DB row but not sent by devices.
export type HealthRow = HealthSnapshot & {
	device_id: number;
	status: HealthStatus;
	check_overrides: Record<string, CheckSeverity>;
	last_heartbeat_at: string | null;
	updated_at: string;
};

export type HealthPlatform = HealthSnapshot["platform"];

// ── Status derivation ─────────────────────────────────────────────────────────

export function deriveHealthStatus (
	platform: HealthPlatform,
	checks: Record<string, { healthy: boolean }>,
	overrides: Record<string, CheckSeverity> = {},
): Exclude<HealthStatus, "offline"> {
	const failed = Object.entries(HealthChecks[platform])
		.filter(([k]) => !checks[k]?.healthy)
		.map(([k, d]) => overrides[k] ?? d.severity);
	if (failed.includes("critical")) {
		return "unhealthy";
	} else if (failed.includes("warning")) {
		return "degraded";
	} // info-severity failures are ignored
	else {
		return "healthy";
	}
}

// ── Resolved per-check state (what the portal renders) ────────────────────────
// One row per registry check, with the override already applied. Duration ("healthy/
// down for X") is device-level, read from health.updated_at — not stored per check.

export type HealthState = {
	key: string;
	healthy: boolean;
	severity: CheckSeverity;        // effective = override ?? registry default
	default_severity: CheckSeverity;
	detail?: unknown;
};

// What the device-health GET/PATCH return: the row plus its resolved check states.
export type HealthView = HealthRow & { states: HealthState[] };

export function deriveHealthStates (
	platform: HealthPlatform,
	checks: Record<string, { healthy: boolean; detail?: unknown }>,
	overrides: Record<string, CheckSeverity> = {},
): HealthState[] {
	return Object.entries(HealthChecks[platform]).map(([key, def]) => ({
		key,
		healthy: checks[key]?.healthy ?? false,
		severity: overrides[key] ?? def.severity,
		default_severity: def.severity,
		detail: checks[key]?.detail,
	}));
}