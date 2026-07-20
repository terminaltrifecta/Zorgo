import { z } from "zod";
import { DiagnosticContextSchema } from "./diagnosticSchemas";

// ── Enums & literal types ─────────────────────────────────────────────────────

export const DEVICE_HEALTH_STATUSES = ["healthy", "degraded", "unhealthy", "offline"] as const;
export type DeviceHealthStatus = (typeof DEVICE_HEALTH_STATUSES)[number];

export const DEVICE_HEALTH_CHECK_MODES = ["periodic", "signal"] as const;
export type DeviceHealthCheckMode = (typeof DEVICE_HEALTH_CHECK_MODES)[number];

export const HEALTH_SIGNAL_RESULTS = ["started", "success", "failure", "timeout", "disconnected", "recovered"] as const;
export type HealthSignalResult = (typeof HEALTH_SIGNAL_RESULTS)[number];

export const HEALTH_CHECK_SEVERITIES = ["critical", "warning"] as const;
export type HealthCheckSeverity = (typeof HEALTH_CHECK_SEVERITIES)[number];

// ── Constants ─────────────────────────────────────────────────────────────────

/** How often the heartbeat fires and periodic checks are emitted. */
export const HEARTBEAT_INTERVAL_MS = 60_000;

// ── Generic catalog definition types ─────────────────────────────────────────

/** Shape of one entry in a health check catalog (e.g. POS_CHECKS). */
export interface HealthCheckDef {
	label: string;
	severity: HealthCheckSeverity;
	mode: DeviceHealthCheckMode;
	sourceLocation: string;
	countsForLiveness: boolean;
}

/** Shape of one entry in a health signal catalog (e.g. POS_SIGNALS). */
export interface HealthSignalDef {
	checkKey: string;
	sourceLocation: string;
	result: HealthSignalResult;
	updatesHealth: boolean;
	nextCheckStatus?: DeviceHealthStatus;
}

// ── Zod schemas ───────────────────────────────────────────────────────────────
// check_key / signal_key are z.string() so the same schemas work for any
// device type (POS, kiosk, …). POS-specific enum schemas live in posHealthChecks.ts.

export const DeviceHealthStatusSchema = z.enum(DEVICE_HEALTH_STATUSES);
export const HealthSignalResultSchema = z.enum(HEALTH_SIGNAL_RESULTS);
export const HealthCheckSeveritySchema = z.enum(HEALTH_CHECK_SEVERITIES);

export const DeviceHealthCheckEventContentSchema = z.object({
	check_key: z.string(),
	source_location: z.string(),
	label: z.string(),
	status: DeviceHealthStatusSchema,
	severity: HealthCheckSeveritySchema,
	failure_reason: z.string().nullable().optional(),
	details: z.record(z.string(), z.any()).optional(),
	counts_for_liveness: z.boolean(),
});
export type DeviceHealthCheckEventContent = z.infer<typeof DeviceHealthCheckEventContentSchema>;

export const DeviceHealthSignalEventContentSchema = z.object({
	signal_key: z.string(),
	check_key: z.string(),
	source_location: z.string(),
	result: HealthSignalResultSchema,
	updates_health: z.boolean(),
	status: DeviceHealthStatusSchema.nullable().optional(),
	failure_reason: z.string().nullable().optional(),
	details: z.record(z.string(), z.any()).optional(),
	diagnostic_run_id: DiagnosticContextSchema.shape.diagnostic_run_id.optional(),
	diagnostic_command_id:
		DiagnosticContextSchema.shape.diagnostic_command_id.optional(),
	device_id: DiagnosticContextSchema.shape.device_id.optional(),
	command_type: DiagnosticContextSchema.shape.command_type.optional(),
});
export type DeviceHealthSignalEventContent = z.infer<typeof DeviceHealthSignalEventContentSchema>;

// ── Generic builders ──────────────────────────────────────────────────────────

export interface BuildHealthSignalOptions {
	failureReason?: string | null;
	details?: Record<string, unknown>;
	status?: DeviceHealthStatus | null;
	/** Override the catalog's default result value (e.g. printer_last_print_recorded). */
	resultOverride?: HealthSignalResult;
	diagnosticRunId?: string;
	diagnosticCommandId?: string;
	deviceId?: string | number;
	commandType?: import("./diagnosticSchemas").DiagnosticCommandType;
}

/** Build a device_health_check event from a catalog entry + runtime boolean. */
export function buildHealthCheckEvent(
	checkKey: string,
	def: HealthCheckDef,
	ok: boolean,
	failureReason: string,
): DeviceHealthCheckEventContent {
	return {
		check_key: checkKey,
		source_location: def.sourceLocation,
		label: def.label,
		status: ok ? "healthy" : def.severity === "critical" ? "unhealthy" : "degraded",
		severity: def.severity,
		failure_reason: ok ? null : failureReason,
		counts_for_liveness: def.countsForLiveness,
	};
}

/** Build a device_sync_signal event from a signal catalog entry + options. */
export function buildSignal(
	signalKey: string,
	def: HealthSignalDef,
	opts: BuildHealthSignalOptions = {},
): DeviceHealthSignalEventContent {
	return {
		signal_key: signalKey,
		check_key: def.checkKey,
		source_location: def.sourceLocation,
		result: opts.resultOverride ?? def.result,
		updates_health: def.updatesHealth,
		status: opts.status ?? def.nextCheckStatus ?? null,
		failure_reason: opts.failureReason ?? null,
		details: opts.details,
		diagnostic_run_id: opts.diagnosticRunId,
		diagnostic_command_id: opts.diagnosticCommandId,
		device_id: opts.deviceId,
		command_type: opts.commandType,
	};
}

// ── Universal signals ─────────────────────────────────────────────────────────
// Signals emitted by universal stores (OrderStore, LogStore) — not POS-specific.
// POS-only signals (printer, drawer) live in native/utils/posHealthChecks.ts.

export const UNIVERSAL_HEALTH_SIGNALS = {
	order_submit_started: {
		checkKey: "api_reachable",
		sourceLocation: "universal.order_store.createPosOrder:start",
		result: "started",
		updatesHealth: false,
	},
	order_submit_succeeded: {
		checkKey: "api_reachable",
		sourceLocation: "universal.order_store.createPosOrder:success",
		result: "success",
		updatesHealth: true,
		nextCheckStatus: "healthy",
	},
	order_submit_failed: {
		checkKey: "api_reachable",
		sourceLocation: "universal.order_store.createPosOrder:failure",
		result: "failure",
		updatesHealth: true,
		nextCheckStatus: "unhealthy",
	},
	realtime_listener_subscribed: {
		checkKey: "realtime_connected",
		sourceLocation: "universal.order_store.orderListener:subscribed",
		result: "success",
		updatesHealth: true,
		nextCheckStatus: "healthy",
	},
	realtime_listener_failed: {
		checkKey: "realtime_connected",
		sourceLocation: "universal.order_store.orderListener:status_failure",
		result: "failure",
		updatesHealth: true,
		nextCheckStatus: "degraded",
	},
	realtime_listener_cleaned_up: {
		checkKey: "realtime_connected",
		sourceLocation: "universal.order_store.orderListener:cleanup",
		result: "disconnected",
		updatesHealth: true,
		nextCheckStatus: "degraded",
	},
	supabase_write_failed: {
		checkKey: "supabase_write",
		sourceLocation: "universal.log_store.pushInteractionQueue:failure",
		result: "failure",
		updatesHealth: true,
		nextCheckStatus: "unhealthy",
	},
	supabase_write_recovered: {
		checkKey: "supabase_write",
		sourceLocation: "universal.log_store.pushInteractionQueue:recovered",
		result: "recovered",
		updatesHealth: true,
		nextCheckStatus: "healthy",
	},
	activation_started: {
		checkKey: "device_verified",
		sourceLocation: "kds.use_kds_boot.start_activation",
		result: "started",
		updatesHealth: false,
	},
	activation_approved: {
		checkKey: "device_verified",
		sourceLocation: "kds.use_kds_boot.activation_poll:approved",
		result: "success",
		updatesHealth: true,
		nextCheckStatus: "healthy",
	},
	activation_failed: {
		checkKey: "device_verified",
		sourceLocation: "kds.use_kds_boot.activation",
		result: "failure",
		updatesHealth: true,
		nextCheckStatus: "unhealthy",
	},
	device_verified: {
		checkKey: "device_verified",
		sourceLocation: "kds.use_kds_boot.verify_device",
		result: "success",
		updatesHealth: true,
		nextCheckStatus: "healthy",
	},
} as const satisfies Record<string, HealthSignalDef>;

export type UniversalHealthSignalKey = keyof typeof UNIVERSAL_HEALTH_SIGNALS;

export function buildUniversalSignal(
	key: UniversalHealthSignalKey,
	opts: BuildHealthSignalOptions = {},
): DeviceHealthSignalEventContent {
	return buildSignal(key, UNIVERSAL_HEALTH_SIGNALS[key], opts);
}

// ── Derived health state & overall status ─────────────────────────────────────

export interface DerivedHealthCheckState {
	checkKey: string;
	label: string;
	severity: HealthCheckSeverity;
	status: DeviceHealthStatus;
	failureReason: string | null;
}

export function deriveOverallDeviceHealthStatus(
	checkStates: Record<string, DerivedHealthCheckState>,
): {
	status: DeviceHealthStatus;
	failureReason: string | null;
} {
	const states = Object.values(checkStates);

	const failingCritical = states.filter(
		(s) => s.status !== "healthy" && s.severity === "critical",
	);
	if (failingCritical.length > 0) {
		return {
			status: "unhealthy",
			failureReason: failingCritical.map((s) => s.failureReason || s.label).join("; "),
		};
	}

	const failingWarnings = states.filter((s) => s.status === "degraded");
	if (failingWarnings.length > 0) {
		return {
			status: "degraded",
			failureReason: failingWarnings.map((s) => s.failureReason || s.label).join("; "),
		};
	}

	return { status: "healthy", failureReason: null };
}
