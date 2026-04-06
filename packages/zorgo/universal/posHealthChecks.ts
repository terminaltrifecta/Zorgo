import { z } from "zod";
import type { HealthCheckDef, HealthSignalDef } from "./deviceHealth";

// ── Source location strings ───────────────────────────────────────────────────
// Shows WHERE IN THE CODEBASE each check originates.
// Periodic checks (mode: "periodic") are gathered by the heartbeat collector.
// Signal checks (mode: "signal") are emitted imperatively from the noted store.

export const POS_SOURCE_LOCATIONS = {
	heartbeat: "pos.mount.heartbeat",
	orderSubmitStart: "universal.order_store.createPosOrder:start",
	orderSubmitSuccess: "universal.order_store.createPosOrder:success",
	orderSubmitFailure: "universal.order_store.createPosOrder:failure",
	orderListenerSubscribed: "universal.order_store.orderListener:subscribed",
	orderListenerFailure: "universal.order_store.orderListener:status_failure",
	orderListenerCleanup: "universal.order_store.orderListener:cleanup",
	printerJobStart: "native.printer_store.sendImageToPrinters:start",
	printerJobSuccess: "native.printer_store.sendImageToPrinters:success",
	printerJobFailure: "native.printer_store.sendImageToPrinters:failure",
	printerJobTimeout: "native.printer_store.sendImageToPrinters:timeout",
	printerLastPrintRecorded: "native.printer_store.sendImageToPrinters:outcome",
	drawerOpenStart: "native.printer_store.openRegister:start",
	drawerOpenSuccess: "native.printer_store.openRegister:success",
	drawerOpenFailure: "native.printer_store.openRegister:failure",
	supabaseWriteRecovered: "universal.log_store.pushInteractionQueue:recovered",
	supabaseWriteFailure: "universal.log_store.pushInteractionQueue:failure",
	// ── Reader connection signals ─────────────────────────────────────────────
	readerDiscoverStarted:      "native.stripe_store.discoverReaders:start",
	readerDiscoverUsbResult:    "native.stripe_store.discoverReaders:usb_result",
	readerDiscoverBtResult:     "native.stripe_store.discoverReaders:bt_result",
	readerDiscoverCycleFailed:  "native.stripe_store.discoverReaders:cycle_failed",
	readerConnectSucceeded:     "native.stripe_store.connectToReader:success",
	readerConnectFailed:        "native.stripe_store.connectToReader:failure",
	readerDisconnected:         "native.stripe_store.onDidDisconnect",
	readerAutoReconnectStarted: "native.stripe_store.onDidStartReaderReconnect",
	readerAutoReconnectSuccess: "native.stripe_store.onDidSucceedReaderReconnect",
	readerReconnectFailed:      "native.stripe_store.onDidFailReaderReconnect",
} as const;

// ── POS health check catalog ──────────────────────────────────────────────────
// Every check that POS or kiosk devices can emit.
//
// Periodic checks are gathered per heartbeat by:
//   - collectPosHealthChecks()   → native/utils/posHealthChecks.ts
//   - collectKioskHealthChecks() → native/utils/kioskHealthChecks.ts
//
// Signal-mode checks are emitted imperatively from the store in sourceLocation.

export const POS_CHECKS = {
	// ── Periodic (emitted on every heartbeat) ─────────────────────────────────
	device_verified: {
		label: "Device verified",
		severity: "critical",
		mode: "periodic",
		sourceLocation: POS_SOURCE_LOCATIONS.heartbeat,
		countsForLiveness: true,
	},
	session_authenticated: {
		label: "Session authenticated",
		severity: "critical",
		mode: "periodic",
		sourceLocation: POS_SOURCE_LOCATIONS.heartbeat,
		countsForLiveness: true,
	},
	location_selected: {
		label: "Location selected",
		severity: "critical",
		mode: "periodic",
		sourceLocation: POS_SOURCE_LOCATIONS.heartbeat,
		countsForLiveness: true,
	},
	menu_loaded: {
		label: "Menu loaded",
		severity: "critical",
		mode: "periodic",
		sourceLocation: POS_SOURCE_LOCATIONS.heartbeat,
		countsForLiveness: true,
	},
	categories_loaded: {
		label: "Categories loaded",
		severity: "critical",
		mode: "periodic",
		sourceLocation: POS_SOURCE_LOCATIONS.heartbeat,
		countsForLiveness: true,
	},
	reader_connected: {
		label: "Reader connected",
		severity: "warning",
		mode: "periodic",
		sourceLocation: POS_SOURCE_LOCATIONS.heartbeat,
		countsForLiveness: true,
	},
	order_listener_active: {
		label: "Order listener active",
		severity: "warning",
		mode: "periodic",
		sourceLocation: POS_SOURCE_LOCATIONS.heartbeat,
		countsForLiveness: true,
	},
	printer_connected: {
		label: "Printer connected",
		severity: "warning",
		mode: "periodic",
		sourceLocation: POS_SOURCE_LOCATIONS.heartbeat,
		countsForLiveness: true,
	},
	// ── Signal-mode (emitted imperatively from stores) ────────────────────────
	printer_roundtrip: {
		label: "Printer roundtrip",
		severity: "warning",
		mode: "signal",
		sourceLocation: POS_SOURCE_LOCATIONS.printerJobStart,
		countsForLiveness: false,
	},
	api_reachable: {
		label: "API reachable",
		severity: "critical",
		mode: "signal",
		sourceLocation: POS_SOURCE_LOCATIONS.orderSubmitStart,
		countsForLiveness: false,
	},
	realtime_connected: {
		label: "Realtime connected",
		severity: "warning",
		mode: "signal",
		sourceLocation: POS_SOURCE_LOCATIONS.orderListenerSubscribed,
		countsForLiveness: false,
	},
	supabase_write: {
		label: "Supabase write",
		severity: "critical",
		mode: "signal",
		sourceLocation: POS_SOURCE_LOCATIONS.supabaseWriteFailure,
		countsForLiveness: false,
	},
	drawer_open: {
		label: "Cash drawer open",
		severity: "warning",
		mode: "signal",
		sourceLocation: POS_SOURCE_LOCATIONS.drawerOpenStart,
		countsForLiveness: false,
	},
} as const satisfies Record<string, HealthCheckDef>;

export type PosCheckKey = keyof typeof POS_CHECKS;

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

export const POS_PERIODIC_CHECK_KEYS = [
	"device_verified",
	"session_authenticated",
	"location_selected",
	"menu_loaded",
	"categories_loaded",
	"reader_connected",
	"order_listener_active",
	"printer_connected",
] as const satisfies readonly PosCheckKey[];

export const KIOSK_PERIODIC_CHECK_KEYS = [
	"device_verified",
	"session_authenticated",
	"location_selected",
	"menu_loaded",
	"categories_loaded",
	"reader_connected",
] as const satisfies readonly PosCheckKey[];

export const PERIODIC_CHECK_KEYS_BY_DEVICE_TYPE = {
	pos: POS_PERIODIC_CHECK_KEYS,
	kiosk: KIOSK_PERIODIC_CHECK_KEYS,
} as const;

/** Liveness checks expected per heartbeat by device type name. */
export const LIVENESS_CHECKS_PER_HEARTBEAT_BY_DEVICE_TYPE = {
	pos: PERIODIC_CHECK_KEYS_BY_DEVICE_TYPE.pos.length,
	kiosk: PERIODIC_CHECK_KEYS_BY_DEVICE_TYPE.kiosk.length,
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
