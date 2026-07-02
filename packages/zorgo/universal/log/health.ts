import { z } from "zod";

// ── Check definition (static registry metadata) ───────────────────────────────

type CheckDef<TDetail = unknown> = {
    severity: "critical" | "warning";
    detail?: z.ZodType<TDetail>;
};

export function check<T = unknown>(severity: "critical" | "warning", detail?: z.ZodType<T>): CheckDef<T> {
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
        ])
    );
    return z.object(shape) as z.ZodObject<{
        [K in keyof T]: z.ZodObject<{
            healthy: z.ZodBoolean;
            detail: z.ZodOptional<T[K] extends CheckDef<infer D> ? z.ZodType<D> : z.ZodUnknown>;
        }>;
    }>;
}

// ── Per-platform check registries ─────────────────────────────────────────────
// "offline" is NOT a check — derived from last_heartbeat_at staleness server-side.
// Add a check here when you need it; severity drives deriveHealthStatus automatically.

export const PosCheckDefs = {
    authenticated:     check("critical"),
    menu_loaded:       check("critical"),
    reader_connected:  check("critical"),
    printer_connected: check("critical"),
	order_listener:    check("critical"),
    battery_healthy:   check("warning", z.object({ percentage: z.number() })),
} satisfies Record<string, CheckDef>;

export const KioskCheckDefs = {
    authenticated:    check("critical"),
    menu_loaded:      check("critical"),
    reader_connected: check("critical"),
    battery_healthy:  check("warning", z.object({ percentage: z.number() })),
} satisfies Record<string, CheckDef>;

export const KdsCheckDefs = {
    authenticated:       check("critical"),
    order_listener: check("critical"),
    battery_healthy:     check("warning", z.object({ percentage: z.number() })),
} satisfies Record<string, CheckDef>;

// ── Generated schemas & types ─────────────────────────────────────────────────

export const PosChecksSchema   = buildChecksSchema(PosCheckDefs);
export const KioskChecksSchema = buildChecksSchema(KioskCheckDefs);
export const KdsChecksSchema   = buildChecksSchema(KdsCheckDefs);

export type PosChecks   = z.infer<typeof PosChecksSchema>;
export type KioskChecks = z.infer<typeof KioskChecksSchema>;
export type KdsChecks   = z.infer<typeof KdsChecksSchema>;

// ── Health row schema (what devices POST) + full DB row type ─────────────────

export const HealthRowSchema = z.discriminatedUnion("platform", [
    z.object({ platform: z.literal("pos"),             checks: PosChecksSchema }),
    z.object({ platform: z.literal("kiosk"),           checks: KioskChecksSchema }),
    z.object({ platform: z.literal("kitchen_display"), checks: KdsChecksSchema }),
]);

export type HealthSnapshot = z.infer<typeof HealthRowSchema>;

// Server-populated fields present in every DB row but not sent by devices.
export type HealthRow = HealthSnapshot & {
    device_id:         number;
    status:            "healthy" | "degraded" | "unhealthy" | "offline";
    last_heartbeat_at: string | null;
    updated_at:        string;
};

export type HealthPlatform = HealthSnapshot["platform"];

// ── Status derivation ─────────────────────────────────────────────────────────

export function deriveHealthStatus(
    defs: Record<string, CheckDef>,
    checks: Record<string, { healthy: boolean }>
): "healthy" | "degraded" | "unhealthy" {
    const failed = Object.entries(defs).filter(([k]) => !checks[k]?.healthy);
    if (failed.some(([, d]) => d.severity === "critical")) return "unhealthy";
    if (failed.length > 0) return "degraded";
    return "healthy";
}
