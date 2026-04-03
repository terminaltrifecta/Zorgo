import { z } from "zod";

export const DEVICE_HEALTH_STATUSES = [
	"healthy",
	"degraded",
	"unhealthy",
	"offline",
] as const;
export type DeviceHealthStatus = (typeof DEVICE_HEALTH_STATUSES)[number];

export const DEVICE_HEALTH_CHECK_MODES = ["periodic", "signal"] as const;
export type DeviceHealthCheckMode = (typeof DEVICE_HEALTH_CHECK_MODES)[number];

export const HEALTH_SIGNAL_RESULTS = [
	"started",
	"success",
	"failure",
	"timeout",
	"disconnected",
	"recovered",
] as const;
export type HealthSignalResult = (typeof HEALTH_SIGNAL_RESULTS)[number];

export const HEALTH_CHECK_SEVERITIES = ["critical", "warning"] as const;
export type HealthCheckSeverity = (typeof HEALTH_CHECK_SEVERITIES)[number];

export const POS_HEALTH_SOURCE_LOCATIONS = {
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
} as const;
export type PosHealthSourceLocation =
	(typeof POS_HEALTH_SOURCE_LOCATIONS)[keyof typeof POS_HEALTH_SOURCE_LOCATIONS];

export const POS_DEVICE_HEALTH_CHECKS = {
	device_verified: {
		label: "Device verified",
		severity: "critical",
		mode: "periodic",
		sourceLocation: POS_HEALTH_SOURCE_LOCATIONS.heartbeat,
		countsForLiveness: true,
	},
	session_authenticated: {
		label: "Session authenticated",
		severity: "critical",
		mode: "periodic",
		sourceLocation: POS_HEALTH_SOURCE_LOCATIONS.heartbeat,
		countsForLiveness: true,
	},
	location_selected: {
		label: "Location selected",
		severity: "critical",
		mode: "periodic",
		sourceLocation: POS_HEALTH_SOURCE_LOCATIONS.heartbeat,
		countsForLiveness: true,
	},
	menu_loaded: {
		label: "Menu loaded",
		severity: "critical",
		mode: "periodic",
		sourceLocation: POS_HEALTH_SOURCE_LOCATIONS.heartbeat,
		countsForLiveness: true,
	},
	categories_loaded: {
		label: "Categories loaded",
		severity: "critical",
		mode: "periodic",
		sourceLocation: POS_HEALTH_SOURCE_LOCATIONS.heartbeat,
		countsForLiveness: true,
	},
	reader_connected: {
		label: "Reader connected",
		severity: "warning",
		mode: "periodic",
		sourceLocation: POS_HEALTH_SOURCE_LOCATIONS.heartbeat,
		countsForLiveness: true,
	},
	order_listener_active: {
		label: "Order listener active",
		severity: "warning",
		mode: "periodic",
		sourceLocation: POS_HEALTH_SOURCE_LOCATIONS.heartbeat,
		countsForLiveness: true,
	},
	printer_connected: {
		label: "Printer connected",
		severity: "warning",
		mode: "periodic",
		sourceLocation: POS_HEALTH_SOURCE_LOCATIONS.heartbeat,
		countsForLiveness: true,
	},
	printer_roundtrip: {
		label: "Printer roundtrip",
		severity: "warning",
		mode: "signal",
		sourceLocation: POS_HEALTH_SOURCE_LOCATIONS.printerJobStart,
		countsForLiveness: false,
	},
	api_reachable: {
		label: "API reachable",
		severity: "critical",
		mode: "signal",
		sourceLocation: POS_HEALTH_SOURCE_LOCATIONS.orderSubmitStart,
		countsForLiveness: false,
	},
	realtime_connected: {
		label: "Realtime connected",
		severity: "warning",
		mode: "signal",
		sourceLocation: POS_HEALTH_SOURCE_LOCATIONS.orderListenerSubscribed,
		countsForLiveness: false,
	},
	supabase_write: {
		label: "Supabase write",
		severity: "critical",
		mode: "signal",
		sourceLocation: POS_HEALTH_SOURCE_LOCATIONS.supabaseWriteFailure,
		countsForLiveness: false,
	},
	drawer_open: {
		label: "Cash drawer open",
		severity: "warning",
		mode: "signal",
		sourceLocation: POS_HEALTH_SOURCE_LOCATIONS.drawerOpenStart,
		countsForLiveness: false,
	},
} as const satisfies Record<
	string,
	{
		label: string;
		severity: HealthCheckSeverity;
		mode: DeviceHealthCheckMode;
		sourceLocation: PosHealthSourceLocation;
		countsForLiveness: boolean;
	}
>;

export type PosDeviceHealthCheckKey = keyof typeof POS_DEVICE_HEALTH_CHECKS;

export const POS_DEVICE_HEALTH_SIGNALS = {
	order_submit_started: {
		checkKey: "api_reachable",
		sourceLocation: POS_HEALTH_SOURCE_LOCATIONS.orderSubmitStart,
		result: "started",
		updatesHealth: false,
	},
	order_submit_succeeded: {
		checkKey: "api_reachable",
		sourceLocation: POS_HEALTH_SOURCE_LOCATIONS.orderSubmitSuccess,
		result: "success",
		updatesHealth: true,
		nextCheckStatus: "healthy",
	},
	order_submit_failed: {
		checkKey: "api_reachable",
		sourceLocation: POS_HEALTH_SOURCE_LOCATIONS.orderSubmitFailure,
		result: "failure",
		updatesHealth: true,
		nextCheckStatus: "unhealthy",
	},
	printer_job_started: {
		checkKey: "printer_roundtrip",
		sourceLocation: POS_HEALTH_SOURCE_LOCATIONS.printerJobStart,
		result: "started",
		updatesHealth: false,
	},
	printer_job_succeeded: {
		checkKey: "printer_roundtrip",
		sourceLocation: POS_HEALTH_SOURCE_LOCATIONS.printerJobSuccess,
		result: "success",
		updatesHealth: true,
		nextCheckStatus: "healthy",
	},
	printer_job_failed: {
		checkKey: "printer_roundtrip",
		sourceLocation: POS_HEALTH_SOURCE_LOCATIONS.printerJobFailure,
		result: "failure",
		updatesHealth: true,
		nextCheckStatus: "degraded",
	},
	printer_job_timed_out: {
		checkKey: "printer_roundtrip",
		sourceLocation: POS_HEALTH_SOURCE_LOCATIONS.printerJobTimeout,
		result: "timeout",
		updatesHealth: true,
		nextCheckStatus: "degraded",
	},
	/** Telemetry-only: last image print outcome (success / failure / timeout). Does not update health. */
	printer_last_print_recorded: {
		checkKey: "printer_roundtrip",
		sourceLocation: POS_HEALTH_SOURCE_LOCATIONS.printerLastPrintRecorded,
		result: "success",
		updatesHealth: false,
	},
	drawer_open_started: {
		checkKey: "drawer_open",
		sourceLocation: POS_HEALTH_SOURCE_LOCATIONS.drawerOpenStart,
		result: "started",
		updatesHealth: false,
	},
	drawer_open_succeeded: {
		checkKey: "drawer_open",
		sourceLocation: POS_HEALTH_SOURCE_LOCATIONS.drawerOpenSuccess,
		result: "success",
		updatesHealth: false,
	},
	drawer_open_failed: {
		checkKey: "drawer_open",
		sourceLocation: POS_HEALTH_SOURCE_LOCATIONS.drawerOpenFailure,
		result: "failure",
		updatesHealth: false,
	},
	realtime_listener_subscribed: {
		checkKey: "realtime_connected",
		sourceLocation: POS_HEALTH_SOURCE_LOCATIONS.orderListenerSubscribed,
		result: "success",
		updatesHealth: true,
		nextCheckStatus: "healthy",
	},
	realtime_listener_failed: {
		checkKey: "realtime_connected",
		sourceLocation: POS_HEALTH_SOURCE_LOCATIONS.orderListenerFailure,
		result: "failure",
		updatesHealth: true,
		nextCheckStatus: "degraded",
	},
	realtime_listener_cleaned_up: {
		checkKey: "realtime_connected",
		sourceLocation: POS_HEALTH_SOURCE_LOCATIONS.orderListenerCleanup,
		result: "disconnected",
		updatesHealth: true,
		nextCheckStatus: "degraded",
	},
	supabase_write_failed: {
		checkKey: "supabase_write",
		sourceLocation: POS_HEALTH_SOURCE_LOCATIONS.supabaseWriteFailure,
		result: "failure",
		updatesHealth: true,
		nextCheckStatus: "unhealthy",
	},
	supabase_write_recovered: {
		checkKey: "supabase_write",
		sourceLocation: POS_HEALTH_SOURCE_LOCATIONS.supabaseWriteRecovered,
		result: "recovered",
		updatesHealth: true,
		nextCheckStatus: "healthy",
	},
} as const satisfies Record<
	string,
	{
		checkKey: PosDeviceHealthCheckKey;
		sourceLocation: PosHealthSourceLocation;
		result: HealthSignalResult;
		updatesHealth: boolean;
		nextCheckStatus?: DeviceHealthStatus;
	}
>;

export type PosDeviceHealthSignalKey = keyof typeof POS_DEVICE_HEALTH_SIGNALS;

const POS_CHECK_KEYS = Object.keys(POS_DEVICE_HEALTH_CHECKS) as [
	PosDeviceHealthCheckKey,
	...PosDeviceHealthCheckKey[],
];
const POS_SIGNAL_KEYS = Object.keys(POS_DEVICE_HEALTH_SIGNALS) as [
	PosDeviceHealthSignalKey,
	...PosDeviceHealthSignalKey[],
];

export const PosDeviceHealthCheckKeySchema = z.enum(POS_CHECK_KEYS);
export const PosDeviceHealthSignalKeySchema = z.enum(POS_SIGNAL_KEYS);
export const DeviceHealthStatusSchema = z.enum(DEVICE_HEALTH_STATUSES);
export const HealthSignalResultSchema = z.enum(HEALTH_SIGNAL_RESULTS);
export const HealthCheckSeveritySchema = z.enum(HEALTH_CHECK_SEVERITIES);

export const DeviceHealthCheckEventContentSchema = z.object({
	check_key: PosDeviceHealthCheckKeySchema,
	source_location: z.string(),
	label: z.string(),
	status: DeviceHealthStatusSchema,
	severity: HealthCheckSeveritySchema,
	failure_reason: z.string().nullable().optional(),
	details: z.record(z.string(), z.any()).optional(),
	counts_for_liveness: z.boolean(),
});
export type DeviceHealthCheckEventContent = z.infer<
	typeof DeviceHealthCheckEventContentSchema
>;

export const DeviceHealthSignalEventContentSchema = z.object({
	signal_key: PosDeviceHealthSignalKeySchema,
	check_key: PosDeviceHealthCheckKeySchema,
	source_location: z.string(),
	result: HealthSignalResultSchema,
	updates_health: z.boolean(),
	status: DeviceHealthStatusSchema.nullable().optional(),
	failure_reason: z.string().nullable().optional(),
	details: z.record(z.string(), z.any()).optional(),
});
export type DeviceHealthSignalEventContent = z.infer<
	typeof DeviceHealthSignalEventContentSchema
>;

export interface PosDeviceHealthSnapshot {
	deviceVerified: boolean;
	authenticated: boolean;
	locationSelected: boolean;
	menuLoaded: boolean;
	categoriesLoaded: boolean;
	readerConnected: boolean;
	orderListenerActive: boolean;
	printerConnected: boolean;
}

export function evaluatePosDeviceHealthSnapshot(
	snapshot: PosDeviceHealthSnapshot,
): DeviceHealthCheckEventContent[] {
	const toStatus = (
		ok: boolean,
		failureReason: string | null,
		checkKey: PosDeviceHealthCheckKey,
	): DeviceHealthCheckEventContent => {
		const def = POS_DEVICE_HEALTH_CHECKS[checkKey];
		return {
			check_key: checkKey,
			source_location: def.sourceLocation,
			label: def.label,
			status: ok ? "healthy" : def.severity === "critical" ? "unhealthy" : "degraded",
			severity: def.severity,
			failure_reason: ok ? null : failureReason,
			counts_for_liveness: def.countsForLiveness,
		};
	};

	return [
		toStatus(
			snapshot.deviceVerified,
			"Device is not verified",
			"device_verified",
		),
		toStatus(
			snapshot.authenticated,
			"Not authenticated",
			"session_authenticated",
		),
		toStatus(
			snapshot.locationSelected,
			"No location selected",
			"location_selected",
		),
		toStatus(snapshot.menuLoaded, "Menu not loaded", "menu_loaded"),
		toStatus(
			snapshot.categoriesLoaded,
			"Categories not loaded",
			"categories_loaded",
		),
		toStatus(
			snapshot.readerConnected,
			"No reader connected",
			"reader_connected",
		),
		toStatus(
			snapshot.orderListenerActive,
			"Order listener not active",
			"order_listener_active",
		),
		toStatus(
			snapshot.printerConnected,
			"No printer connected",
			"printer_connected",
		),
	];
}

export interface BuildHealthSignalOptions {
	failureReason?: string | null;
	details?: Record<string, unknown>;
	status?: DeviceHealthStatus | null;
	/** When set, overrides the catalog `result` (e.g. printer_last_print_recorded). */
	resultOverride?: HealthSignalResult;
}

export function buildPosDeviceHealthSignal(
	signalKey: PosDeviceHealthSignalKey,
	options: BuildHealthSignalOptions = {},
): DeviceHealthSignalEventContent {
	const def = POS_DEVICE_HEALTH_SIGNALS[signalKey];
	const nextStatus = "nextCheckStatus" in def ? def.nextCheckStatus : undefined;
	return {
		signal_key: signalKey,
		check_key: def.checkKey,
		source_location: def.sourceLocation,
		result: options.resultOverride ?? def.result,
		updates_health: def.updatesHealth,
		status: options.status ?? nextStatus ?? null,
		failure_reason: options.failureReason ?? null,
		details: options.details,
	};
}

export interface DerivedHealthCheckState {
	checkKey: PosDeviceHealthCheckKey;
	label: string;
	severity: HealthCheckSeverity;
	status: DeviceHealthStatus;
	failureReason: string | null;
}

export function deriveOverallDeviceHealthStatus(
	checkStates: Partial<Record<PosDeviceHealthCheckKey, DerivedHealthCheckState>>,
): {
	status: DeviceHealthStatus;
	failureReason: string | null;
} {
	const states = Object.values(checkStates).filter(
		(state): state is DerivedHealthCheckState => Boolean(state),
	);

	const failingCritical = states.filter(
		(state) =>
			state.status !== "healthy" &&
			POS_DEVICE_HEALTH_CHECKS[state.checkKey].severity === "critical",
	);
	if (failingCritical.length > 0) {
		return {
			status: "unhealthy",
			failureReason:
				failingCritical.map((state) => state.failureReason || state.label).join("; "),
		};
	}

	const failingWarnings = states.filter((state) => state.status === "degraded");
	if (failingWarnings.length > 0) {
		return {
			status: "degraded",
			failureReason:
				failingWarnings.map((state) => state.failureReason || state.label).join("; "),
		};
	}

	return { status: "healthy", failureReason: null };
}
