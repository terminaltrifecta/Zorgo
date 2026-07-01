import { z } from "zod";

// ── Base check entry ──────────────────────────────────────────────────────────
// healthy: the yes/no judgment from the heartbeat.
// detail: unvalidated richness — connected printers array, reader serial, etc.
// The portal renders detail via PayloadView; we don't validate its shape.

export const CheckSchema = z.object({
	healthy: z.boolean(),
	detail: z.any().optional(),
});
export type Check = z.infer<typeof CheckSchema>;

// ── Per-platform checks schemas ───────────────────────────────────────────────

export const PosChecksSchema = z.object({
	device_verified: CheckSchema,
	session_authenticated: CheckSchema,
	location_selected: CheckSchema,
	menu_loaded: CheckSchema,
	categories_loaded: CheckSchema,
	reader_connected: CheckSchema,
	order_listener_active: CheckSchema,
	printer_connected: CheckSchema,
	printer_roundtrip: CheckSchema,
	api_reachable: CheckSchema,
	realtime_connected: CheckSchema,
	supabase_write: CheckSchema,
	drawer_open: CheckSchema,
	order_received: CheckSchema,
	order_render_ready: CheckSchema,
	print_queue_activity: CheckSchema,
});
export type PosChecks = z.infer<typeof PosChecksSchema>;

export const KioskChecksSchema = z.object({
	device_verified: CheckSchema,
	session_authenticated: CheckSchema,
	location_selected: CheckSchema,
	menu_loaded: CheckSchema,
	categories_loaded: CheckSchema,
	reader_connected: CheckSchema,
});
export type KioskChecks = z.infer<typeof KioskChecksSchema>;

export const KdsChecksSchema = z.object({
	device_verified: CheckSchema,
	session_authenticated: CheckSchema,
	location_selected: CheckSchema,
	order_listener_active: CheckSchema,
});
export type KdsChecks = z.infer<typeof KdsChecksSchema>;

// ── Health table row (discriminated by platform) ──────────────────────────────
// platform is a top-level column so the row is self-describing.
// Narrowing on platform gives typed checks: row.checks.printer_connected.detail

const BaseHealth = z.object({
	device_id: z.number(),
	status: z.enum(["healthy", "degraded", "unhealthy", "offline"]),
	last_heartbeat_at: z.iso.datetime().nullable(),
	updated_at: z.iso.datetime(),
});

export const HealthRowSchema = z.discriminatedUnion("platform", [
	BaseHealth.extend({ platform: z.literal("pos"), checks: PosChecksSchema }),
	BaseHealth.extend({ platform: z.literal("kiosk"), checks: KioskChecksSchema }),
	BaseHealth.extend({ platform: z.literal("kitchen_display"), checks: KdsChecksSchema }),
]);
export type HealthRow = z.infer<typeof HealthRowSchema>;
export type HealthPlatform = HealthRow["platform"];
