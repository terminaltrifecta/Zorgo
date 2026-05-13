import { create } from "zustand";
import { devtools } from "zustand/middleware";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase as universalSupabase } from "../utils/supabase";
import type { DeviceRecord, LogEntry } from "../interfaces";
import {
	InteractionContent,
	InteractionMetadata,
	Interaction,
	InteractionSchema,
	InteractionSignature,
} from "../schemas";
import {
	interactionEvents,
	type InteractionEventName,
} from "../interactionEvents";
import {
	buildUniversalSignal,
	deriveOverallDeviceHealthStatus,
	HEARTBEAT_INTERVAL_MS,
	type DerivedHealthCheckState,
	type DeviceHealthCheckEventContent,
	type DeviceHealthSignalEventContent,
	type DeviceHealthStatus,
} from "../deviceHealth";
import type { DiagnosticEventContext } from "./logDiagnostics";
import { LocationStore, LogStore } from ".";

type TrackContent<E extends string> = E extends InteractionEventName
	? import("zod").z.infer<(typeof interactionEvents)[E]>
	: InteractionContent;

interface ConnectivityStatus {
	wifi: boolean;
	internet: boolean | null;
	bluetooth: boolean;
	api: boolean;
	lastChecked: string | null;
}

export interface HeartbeatCollectionResult {
	healthChecks: DeviceHealthCheckEventContent[];
	connectivityStatus?: Partial<Omit<ConnectivityStatus, "lastChecked">>;
	diagnosticContext?: Record<string, unknown>;
}

const DEFAULT_CONNECTIVITY_STATUS: ConnectivityStatus = {
	wifi: false,
	internet: null,
	bluetooth: false,
	api: false,
	lastChecked: null,
};

interface LogState {
	logLevel: number;

	buffer: LogEntry[];
	trackingQueue: Interaction[];

	interactionMetadata?: InteractionMetadata;
	interactionSignature?: InteractionSignature;

	connectivityStatus: ConnectivityStatus;
	lastErrorSent: { message: string; timestamp: number } | null;
	supabaseClient: SupabaseClient;
	flushInterval: ReturnType<typeof setInterval> | null;
	heartbeatInterval: ReturnType<typeof setInterval> | null;
	healthCheckStates: Record<string, DerivedHealthCheckState>;
	overallHealthStatus: DeviceHealthStatus | null;
	overallFailureReason: string | null;
	lastInteractionFlushFailed: boolean;
	activeDiagnosticContext: DiagnosticEventContext | null;
	diagnosticOrderContexts: Record<number, DiagnosticEventContext>;

	setSupabaseClient: (client: SupabaseClient) => void;
	setMetadata: (metadata: InteractionMetadata) => void;
	setSignature: (signature: InteractionSignature) => void;
	setConnectivityStatus: (
		status: Partial<Omit<ConnectivityStatus, "lastChecked">>,
	) => void;
	setActiveDiagnosticContext: (context: DiagnosticEventContext | null) => void;
	registerDiagnosticOrderContext: (
		orderId: number,
		context: DiagnosticEventContext,
	) => void;
	getDiagnosticOrderContext: (orderId: number) => DiagnosticEventContext | null;
	clearDiagnosticOrderContext: (orderId: number) => void;

	context: DeviceRecord | null;
	info: (message: string) => void;
	warn: (message: string) => void;
	error: (message: string) => void;
	getLogSnapshot: () => LogEntry[];
	track: <E extends string>(eventName: E, content: TrackContent<E>) => void;
	pushInteractionQueue: () => Promise<void>;
	applyDeviceHealthChecks: (
		checks: DeviceHealthCheckEventContent[],
	) => Promise<void>;
	trackHealthSignal: (signal: DeviceHealthSignalEventContent) => Promise<void>;
	initialize: () => () => void;
	reportError: (error: Error, critical?: boolean) => Promise<void>;
	startHeartbeat: (
		collectHealthChecks: () =>
			| DeviceHealthCheckEventContent[]
			| Promise<DeviceHealthCheckEventContent[]>
			| HeartbeatCollectionResult
			| Promise<HeartbeatCollectionResult>,
		intervalMs?: number,
	) => void;
	stopHeartbeat: () => void;
}

const MAX_BUFFER = 30;
const DEDUPE_WINDOW_MS = 60_000;
const FLUSH_INTERVAL_MS = 5_000;

const push = (set: any, level: LogEntry["level"], message: string) =>
	set((state: any) => ({
		buffer: [
			...state.buffer,
			{ level, message, timestamp: new Date().toISOString() },
		].slice(-MAX_BUFFER),
	}));

async function updateDevicesLastSeen(
	supabaseClient: SupabaseClient,
	deviceIds: string[],
) {
	if (deviceIds.length === 0) return;

	const { error } = await supabaseClient
		.from("devices")
		.update({ last_seen: new Date().toISOString() })
		.in("device_id", deviceIds);

	if (error) {
		console.error("[LogStore] last_seen update failed:", error.message);
	}
}

/** Persist a device_health row when overall status changes. */
async function insertHealthTransition(
	supabaseClient: SupabaseClient,
	deviceId: string,
	status: DeviceHealthStatus,
	failureReason: string | null,
) {
	const { error } = await supabaseClient.from("device_health").insert({
		device_id: deviceId,
		location_id: LocationStore.getState().selectedLocation?.location_id || null,
		status,
		failure_reason: failureReason,
	});

	if (error) {
		console.error(
			"[LogStore] device_health transition insert failed:",
			error.message,
		);
	} else {
		console.log("[LogStore] device_health transition inserted:", {
			deviceId,
			status,
			failureReason,
		});
	}
}

const useLogStore = create<LogState>()(
	devtools(
		(set, get) => ({
			logLevel: 1,

			buffer: [],
			context: null,
			trackingQueue: [],
			connectivityStatus: DEFAULT_CONNECTIVITY_STATUS,
			lastErrorSent: null,
			supabaseClient: universalSupabase,
			flushInterval: null,
			heartbeatInterval: null,
			healthCheckStates: {},
			overallHealthStatus: null,
			overallFailureReason: null,
			lastInteractionFlushFailed: false,
			activeDiagnosticContext: null,
			diagnosticOrderContexts: {},

			setSupabaseClient: (client) => set({ supabaseClient: client }),

			setMetadata: (metadata: InteractionMetadata) =>
				set({ interactionMetadata: metadata }),

			setSignature: (signature: InteractionSignature) =>
				set({ interactionSignature: signature }),

			setConnectivityStatus: (status) =>
				set((state) => ({
					connectivityStatus: {
						...state.connectivityStatus,
						...status,
						lastChecked: new Date().toISOString(),
					},
				})),

			setActiveDiagnosticContext: (context) =>
				set({ activeDiagnosticContext: context }),

			registerDiagnosticOrderContext: (orderId, context) =>
				set((state) => ({
					diagnosticOrderContexts: {
						...state.diagnosticOrderContexts,
						[orderId]: context,
					},
				})),

			getDiagnosticOrderContext: (orderId) =>
				get().diagnosticOrderContexts[orderId] ?? null,

			clearDiagnosticOrderContext: (orderId) =>
				set((state) => {
					const next = { ...state.diagnosticOrderContexts };
					delete next[orderId];
					return { diagnosticOrderContexts: next };
				}),

			info: (message) => push(set, "info", message),
			warn: (message) => push(set, "warn", message),
			error: (message) => push(set, "error", message),

			getLogSnapshot: () => [...get().buffer],

			reportError: async (error: Error, critical?: boolean) => {
				const { lastErrorSent } = get();

				const errorMessage = error?.message ?? "Unknown error";
				const now = Date.now();

				if (
					lastErrorSent?.message === errorMessage &&
					now - lastErrorSent.timestamp < DEDUPE_WINDOW_MS
				) {
					return;
				}

				const logSnapshot = get().getLogSnapshot();

				get().track("system_error", {
					message: errorMessage,
					stack_trace: error.stack || null,
					log_history: logSnapshot,
					critical: critical ?? false,
				});

				set({ lastErrorSent: { message: errorMessage, timestamp: now } });
			},

			track: <E extends string>(eventName: E, content: TrackContent<E>) => {
				const { interactionSignature, interactionMetadata } = get();

				if (!interactionSignature) {
					get().logLevel >= 3 &&
						console.error(
							"[LogStore] Interaction signature not set. Cannot track event.",
						);
					return;
				}

				if (!interactionMetadata) {
					get().logLevel >= 3 &&
						console.error(
							"[LogStore] Interaction metadata not set. Cannot track event.",
						);
					return;
				}

				if (!(eventName in interactionEvents)) {
					get().logLevel >= 3 &&
						console.error(`[LogStore] Invalid event name: "${eventName}"`);
					return;
				}

				const schema = interactionEvents[eventName as InteractionEventName];
				const activeDiagnosticContext = get().activeDiagnosticContext;
				let nextContent = content as Record<string, unknown>;
				if (
					activeDiagnosticContext &&
					(eventName === "pos_telemetry" || eventName === "device_sync_signal")
				) {
					nextContent = {
						...nextContent,
						diagnostic_run_id:
							nextContent.diagnostic_run_id ??
							activeDiagnosticContext.diagnostic_run_id,
						diagnostic_command_id:
							nextContent.diagnostic_command_id ??
							activeDiagnosticContext.diagnostic_command_id,
						device_id:
							nextContent.device_id ?? activeDiagnosticContext.device_id,
						command_type:
							nextContent.command_type ?? activeDiagnosticContext.command_type,
					};
				}

				const result = schema.safeParse(nextContent);
				if (!result.success) {
					console.error(
						`[LogStore] Invalid content for "${eventName}":`,
						result.error.issues,
					);
					return;
				}

				const interaction = InteractionSchema.parse({
					event_name: eventName,
					timestamp: new Date().toISOString(),
					...interactionSignature,
					properties: {
						metadata: interactionMetadata,
						content: result.data,
					},
				});

				set((state) => ({
					trackingQueue: [...state.trackingQueue, interaction],
				}));
			},

			applyDeviceHealthChecks: async (checks) => {
				if (checks.length === 0) return;

				console.log(
					"[LogStore] applyDeviceHealthChecks:",
					checks.map((check) => ({
						checkKey: check.check_key,
						status: check.status,
						failureReason: check.failure_reason ?? null,
						sourceLocation: check.source_location,
					})),
				);

				for (const check of checks) {
					get().track("device_health_check", check);
				}

				const nextCheckStates = { ...get().healthCheckStates };
				for (const check of checks) {
					nextCheckStates[check.check_key] = {
						checkKey: check.check_key,
						label: check.label,
						severity: check.severity,
						status: check.status,
						failureReason: check.failure_reason ?? null,
					};
				}

				set({ healthCheckStates: nextCheckStates });

				const nextOverall = deriveOverallDeviceHealthStatus(nextCheckStates);
				const {
					overallHealthStatus,
					overallFailureReason,
					interactionSignature,
					supabaseClient,
				} = get();

				set({
					overallHealthStatus: nextOverall.status,
					overallFailureReason: nextOverall.failureReason,
				});

				console.log("[LogStore] Derived overall health from periodic checks:", {
					status: nextOverall.status,
					failureReason: nextOverall.failureReason,
				});

				if (
					nextOverall.status === overallHealthStatus &&
					nextOverall.failureReason === overallFailureReason
				) {
					return;
				}

				if (!interactionSignature?.device_id) return;
				await insertHealthTransition(
					supabaseClient,
					interactionSignature.device_id,
					nextOverall.status,
					nextOverall.failureReason,
				);
			},

			trackHealthSignal: async (signal) => {
				console.log("[LogStore] trackHealthSignal:", {
					signalKey: signal.signal_key,
					checkKey: signal.check_key,
					status: signal.status ?? null,
					failureReason: signal.failure_reason ?? null,
					sourceLocation: signal.source_location,
					details: signal.details ?? null,
				});

				get().track("device_sync_signal", signal);

				if (!signal.updates_health || !signal.status) return;

				const existing = get().healthCheckStates[signal.check_key];
				const nextCheckStates = {
					...get().healthCheckStates,
					[signal.check_key]: {
						checkKey: signal.check_key,
						label: existing?.label ?? signal.check_key,
						severity: existing?.severity ?? "warning",
						status: signal.status,
						failureReason: signal.failure_reason ?? null,
					},
				};

				set({ healthCheckStates: nextCheckStates });

				const nextOverall = deriveOverallDeviceHealthStatus(nextCheckStates);
				const {
					overallHealthStatus,
					overallFailureReason,
					interactionSignature,
					supabaseClient,
				} = get();

				set({
					overallHealthStatus: nextOverall.status,
					overallFailureReason: nextOverall.failureReason,
				});

				console.log("[LogStore] Derived overall health from sync signal:", {
					signalKey: signal.signal_key,
					status: nextOverall.status,
					failureReason: nextOverall.failureReason,
				});

				if (
					nextOverall.status === overallHealthStatus &&
					nextOverall.failureReason === overallFailureReason
				) {
					return;
				}

				if (!interactionSignature?.device_id) return;
				await insertHealthTransition(
					supabaseClient,
					interactionSignature.device_id,
					nextOverall.status,
					nextOverall.failureReason,
				);
			},

			pushInteractionQueue: async () => {
				const { trackingQueue, supabaseClient } = get();
				if (trackingQueue.length === 0) return;

				const batch = [...trackingQueue];
				console.log("[LogStore] pushInteractionQueue flushing batch:", {
					size: batch.length,
					eventNames: batch.map((interaction) => interaction.event_name),
				});
				set({ trackingQueue: [] });

				const { error: insertError } = await supabaseClient
					.from("interactions")
					.insert(batch);

				if (insertError) {
					const wasAlreadyFailing = get().lastInteractionFlushFailed;
					console.error(
						"[LogStore] pushInteractionQueue failed:",
						insertError.message,
						"code" in insertError
							? (insertError as { code?: string }).code
							: undefined,
						"details" in insertError
							? (insertError as { details?: string }).details
							: undefined,
						"hint" in insertError
							? (insertError as { hint?: string }).hint
							: undefined,
					);
					set((state) => ({
						trackingQueue: [...batch, ...state.trackingQueue],
						lastInteractionFlushFailed: true,
					}));
					if (!wasAlreadyFailing) {
						await get().trackHealthSignal(
							buildUniversalSignal("supabase_write_failed", {
								failureReason: insertError.message,
								details: { batch_size: batch.length },
							}),
						);
					}
					return;
				}

				const deviceIds = Array.from(
					new Set(
						batch
							.map((interaction) => interaction.device_id)
							.filter((deviceId): deviceId is string => Boolean(deviceId)),
					),
				);
				await updateDevicesLastSeen(supabaseClient, deviceIds);
				console.log("[LogStore] pushInteractionQueue insert succeeded:", {
					size: batch.length,
					deviceIds,
				});

				if (get().lastInteractionFlushFailed) {
					set({ lastInteractionFlushFailed: false });
					await get().trackHealthSignal(
						buildUniversalSignal("supabase_write_recovered", {
							details: { batch_size: batch.length },
						}),
					);
				}
			},

			initialize: () => {
				const existingInterval = get().flushInterval;
				if (existingInterval) clearInterval(existingInterval);

				const flushInterval = setInterval(() => {
					void get().pushInteractionQueue();
				}, FLUSH_INTERVAL_MS);
				set({ flushInterval });

				return () => {
					const interval = get().flushInterval;
					if (interval) {
						clearInterval(interval);
						set({ flushInterval: null });
					}
					void get().pushInteractionQueue();
				};
			},

			startHeartbeat: (
				collectHealthChecks,
				intervalMs = HEARTBEAT_INTERVAL_MS,
			) => {
				const existingHb = get().heartbeatInterval;
				if (existingHb) clearInterval(existingHb);

				const sendHeartbeat = async () => {
					const { interactionSignature, supabaseClient } = get();
					if (!interactionSignature?.device_id) return;

					console.log("[LogStore] Heartbeat tick:", {
						deviceId: interactionSignature.device_id,
						locationId:
							LocationStore.getState().selectedLocation?.location_id ?? null,
						timestamp: new Date().toISOString(),
					});

					const collected = await collectHealthChecks();
					const snapshot = Array.isArray(collected)
						? { healthChecks: collected }
						: collected;
					if (snapshot.connectivityStatus) {
						get().setConnectivityStatus(snapshot.connectivityStatus);
					} else {
						get().setConnectivityStatus({});
					}
					await get().applyDeviceHealthChecks(snapshot.healthChecks);
					await updateDevicesLastSeen(supabaseClient, [
						interactionSignature.device_id,
					]);
					console.log("[LogStore] Heartbeat last_seen updated:", {
						deviceId: interactionSignature.device_id,
					});
					await get().pushInteractionQueue();
					console.log("[LogStore] Heartbeat cycle complete:", {
						deviceId: interactionSignature.device_id,
						checkCount: snapshot.healthChecks.length,
					});
				};

				void sendHeartbeat();
				const interval = setInterval(() => {
					void sendHeartbeat();
				}, intervalMs);
				set({ heartbeatInterval: interval });
			},

			stopHeartbeat: () => {
				const interval = get().heartbeatInterval;
				if (!interval) return;

				clearInterval(interval);
				set({ heartbeatInterval: null });
			},
		}),
		{ name: "LogStore" },
	),
);


export default useLogStore;
