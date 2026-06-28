import { z } from "zod";
import type { HealthCheckDef, HealthSignalDef } from "./deviceHealth";
import {
	POS_HEALTH_CHECK_CATALOG,
	POS_PERIODIC_CHECK_KEY_LIST,
	POS_SOURCE_LOCATIONS,
	POS_SYNC_CHECK_KEY_LIST,
	KIOSK_PERIODIC_CHECK_KEY_LIST,
	KDS_PERIODIC_CHECK_KEY_LIST,
	type NativePosCheckKey,
} from "../native/health/posHealthRegistry";

export { POS_SOURCE_LOCATIONS };
export const POS_CHECK_CATALOG = POS_HEALTH_CHECK_CATALOG;

export const POS_CHECKS = Object.fromEntries(
	Object.entries(POS_HEALTH_CHECK_CATALOG).map(([key, def]) => [
		key,
		{
			label: def.label,
			severity: def.severity,
			mode: def.mode === "sync" ? "signal" : "periodic",
			sourceLocation: def.sourceLocation,
			countsForLiveness: def.countsForLiveness,
		} satisfies HealthCheckDef,
	]),
) as Record<NativePosCheckKey, HealthCheckDef>;

export type PosCheckKey = NativePosCheckKey;

// ── POS signal catalog (printer + drawer only) ────────────────────────────────
// Order, realtime, and supabase_write signals live in UNIVERSAL_HEALTH_SIGNALS
// (deviceHealth.ts) because they are emitted from universal stores.

export const POS_SIGNALS = {
	printer_job_started: {
		checkKey: "printer_roundtrip",
		sourceLocation: POS_SOURCE_LOCATIONS.printerJobStart,
		result: "started",
		updatesHealth: false,
	},
	printer_job_succeeded: {
		checkKey: "printer_roundtrip",
		sourceLocation: POS_SOURCE_LOCATIONS.printerJobSuccess,
		result: "success",
		updatesHealth: true,
		nextCheckStatus: "healthy",
	},
	printer_job_failed: {
		checkKey: "printer_roundtrip",
		sourceLocation: POS_SOURCE_LOCATIONS.printerJobFailure,
		result: "failure",
		updatesHealth: true,
		nextCheckStatus: "degraded",
	},
	printer_job_timed_out: {
		checkKey: "printer_roundtrip",
		sourceLocation: POS_SOURCE_LOCATIONS.printerJobTimeout,
		result: "timeout",
		updatesHealth: true,
		nextCheckStatus: "degraded",
	},
	/** Telemetry-only: last image print outcome. Does not update health. */
	printer_last_print_recorded: {
		checkKey: "printer_roundtrip",
		sourceLocation: POS_SOURCE_LOCATIONS.printerLastPrintRecorded,
		result: "success",
		updatesHealth: false,
	},
	drawer_open_started: {
		checkKey: "drawer_open",
		sourceLocation: POS_SOURCE_LOCATIONS.drawerOpenStart,
		result: "started",
		updatesHealth: false,
	},
	drawer_open_succeeded: {
		checkKey: "drawer_open",
		sourceLocation: POS_SOURCE_LOCATIONS.drawerOpenSuccess,
		result: "success",
		updatesHealth: false,
	},
	drawer_open_failed: {
		checkKey: "drawer_open",
		sourceLocation: POS_SOURCE_LOCATIONS.drawerOpenFailure,
		result: "failure",
		updatesHealth: false,
	},
	order_received: {
		checkKey: "order_received",
		sourceLocation: POS_SOURCE_LOCATIONS.orderReceived,
		result: "success",
		updatesHealth: false,
	},
	order_render_ready: {
		checkKey: "order_render_ready",
		sourceLocation: POS_SOURCE_LOCATIONS.orderRenderReady,
		result: "success",
		updatesHealth: false,
	},
	print_queue_called: {
		checkKey: "print_queue_activity",
		sourceLocation: POS_SOURCE_LOCATIONS.printQueueCalled,
		result: "started",
		updatesHealth: false,
	},
	print_queue_processing_started: {
		checkKey: "print_queue_activity",
		sourceLocation: POS_SOURCE_LOCATIONS.printQueueProcessingStarted,
		result: "started",
		updatesHealth: false,
	},
	// ── Reader connection signals ─────────────────────────────────────────────
	// Telemetry-only: a discovery cycle has started.
	reader_discover_started: {
		checkKey: "reader_connected",
		sourceLocation: POS_SOURCE_LOCATIONS.readerDiscoverStarted,
		result: "started",
		updatesHealth: false,
	},
	// Telemetry-only: USB phase completed (resultOverride at call-site: "success" | "failure").
	reader_discover_usb_result: {
		checkKey: "reader_connected",
		sourceLocation: POS_SOURCE_LOCATIONS.readerDiscoverUsbResult,
		result: "failure",
		updatesHealth: false,
	},
	// Telemetry-only: Bluetooth phase completed (resultOverride at call-site: "success" | "failure").
	reader_discover_bt_result: {
		checkKey: "reader_connected",
		sourceLocation: POS_SOURCE_LOCATIONS.readerDiscoverBtResult,
		result: "failure",
		updatesHealth: false,
	},
	// All 4 discovery phases exhausted with no reader found → reader is unhealthy.
	reader_discover_cycle_failed: {
		checkKey: "reader_connected",
		sourceLocation: POS_SOURCE_LOCATIONS.readerDiscoverCycleFailed,
		result: "failure",
		updatesHealth: true,
		nextCheckStatus: "unhealthy",
	},
	// Reader connected successfully (manual discovery or auto-reconnect).
	reader_connect_succeeded: {
		checkKey: "reader_connected",
		sourceLocation: POS_SOURCE_LOCATIONS.readerConnectSucceeded,
		result: "success",
		updatesHealth: true,
		nextCheckStatus: "healthy",
	},
	// Reader connect attempt failed.
	reader_connect_failed: {
		checkKey: "reader_connected",
		sourceLocation: POS_SOURCE_LOCATIONS.readerConnectFailed,
		result: "failure",
		updatesHealth: true,
		nextCheckStatus: "degraded",
	},
	// Reader disconnected (clean or unexpected).
	reader_disconnected: {
		checkKey: "reader_connected",
		sourceLocation: POS_SOURCE_LOCATIONS.readerDisconnected,
		result: "disconnected",
		updatesHealth: true,
		nextCheckStatus: "degraded",
	},
	// SDK's Bluetooth auto-reconnect cycle has started.
	reader_auto_reconnect_started: {
		checkKey: "reader_connected",
		sourceLocation: POS_SOURCE_LOCATIONS.readerAutoReconnectStarted,
		result: "started",
		updatesHealth: false,
	},
	// SDK's Bluetooth auto-reconnect succeeded.
	reader_auto_reconnect_succeeded: {
		checkKey: "reader_connected",
		sourceLocation: POS_SOURCE_LOCATIONS.readerAutoReconnectSuccess,
		result: "success",
		updatesHealth: true,
		nextCheckStatus: "healthy",
	},
	// SDK's Bluetooth auto-reconnect failed — manual discovery cycle will take over.
	reader_reconnect_failed: {
		checkKey: "reader_connected",
		sourceLocation: POS_SOURCE_LOCATIONS.readerReconnectFailed,
		result: "failure",
		updatesHealth: true,
		nextCheckStatus: "degraded",
	},
} as const satisfies Record<string, HealthSignalDef>;

export type PosSignalKey = keyof typeof POS_SIGNALS;

export const POS_PERIODIC_CHECK_KEYS = POS_PERIODIC_CHECK_KEY_LIST;
export const POS_SYNC_CHECK_KEYS = POS_SYNC_CHECK_KEY_LIST;
export const KIOSK_PERIODIC_CHECK_KEYS = KIOSK_PERIODIC_CHECK_KEY_LIST;
export const KDS_PERIODIC_CHECK_KEYS = KDS_PERIODIC_CHECK_KEY_LIST;

// Keys match devices.device_types.device_type_name (lowercased) so the backend liveness math
// resolves each device type. kitchen_display = the KDS app_source.
export const PERIODIC_CHECK_KEYS_BY_DEVICE_TYPE = {
	pos: POS_PERIODIC_CHECK_KEYS,
	kiosk: KIOSK_PERIODIC_CHECK_KEYS,
	kitchen_display: KDS_PERIODIC_CHECK_KEYS,
} as const;

/** Liveness checks expected per heartbeat by device type name. */
export const LIVENESS_CHECKS_PER_HEARTBEAT_BY_DEVICE_TYPE = {
	pos: PERIODIC_CHECK_KEYS_BY_DEVICE_TYPE.pos.length,
	kiosk: PERIODIC_CHECK_KEYS_BY_DEVICE_TYPE.kiosk.length,
	kitchen_display: PERIODIC_CHECK_KEYS_BY_DEVICE_TYPE.kitchen_display.length,
} as const;

// ── Zod enum schemas (for POS-specific validation in backend / site) ──────────

const POS_CHECK_KEYS = Object.keys(POS_CHECKS) as [PosCheckKey, ...PosCheckKey[]];
const POS_SIGNAL_KEYS = Object.keys(POS_SIGNALS) as [PosSignalKey, ...PosSignalKey[]];

export const PosCheckKeySchema = z.enum(POS_CHECK_KEYS);
export const PosSignalKeySchema = z.enum(POS_SIGNAL_KEYS);

// ── Backward-compat aliases ───────────────────────────────────────────────────

export { POS_CHECKS as POS_DEVICE_HEALTH_CHECKS };
export type { PosCheckKey as PosDeviceHealthCheckKey };
export { PosCheckKeySchema as PosDeviceHealthCheckKeySchema };
