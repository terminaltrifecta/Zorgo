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
import { LocationStore } from ".";

type TrackContent<E extends string> = E extends InteractionEventName
	? import("zod").z.infer<(typeof interactionEvents)[E]>
	: InteractionContent;

interface ConnectivityStatus {
	wifi: boolean;
	/** `null` when the OS has not reported reachability yet (common on Android). */
	internet: boolean | null;
	bluetooth: boolean;
	api: boolean;
	lastChecked: string | null;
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

	interactionMetadata?: InteractionMetadata; // used for unchanging aspects of the device. these are stored within a jsonb column in the interactions table
	interactionSignature?: InteractionSignature; // used for important aspects on the interaction's identification. these are stored in native columns

	connectivityStatus: ConnectivityStatus;
	lastErrorSent: { message: string; timestamp: number } | null;
	supabaseClient: SupabaseClient; // devices are going to have different supabase clients than websites
	flushInterval: ReturnType<typeof setInterval> | null;
	heartbeatInterval: ReturnType<typeof setInterval> | null;

	setSupabaseClient: (client: SupabaseClient) => void;
	setMetadata: (metadata: InteractionMetadata) => void;
	setSignature: (signature: InteractionSignature) => void;

	context: DeviceRecord | null;
	info: (message: string) => void;
	warn: (message: string) => void;
	error: (message: string) => void;
	getLogSnapshot: () => LogEntry[];

	/**
	 * Queues an interaction event. Call initialize() first to start periodic flushing.
	 * If the event name is registered in interactionEvents, content is validated against its schema.
	 */
	track: <E extends string>(eventName: E, content: TrackContent<E>) => void;

	/** Flushes all queued interactions to the database in a single batch insert. */
	pushInteractionQueue: () => Promise<void>;

	/**
	 * Starts periodic queue flushing. Returns a cleanup function that stops
	 * the interval and performs a final flush.
	 */
	initialize: () => () => void;

	reportError: (error: Error, critical?: boolean) => Promise<void>;

	startHeartbeat: (checkHealth: () => string) => void;
	stopHeartbeat: () => void;
}

const MAX_BUFFER = 30;
const DEDUPE_WINDOW_MS = 60_000;
const HEARTBEAT_MS = 60_000;
const FLUSH_INTERVAL_MS = 5_000;

const push = (set: any, level: LogEntry["level"], message: string) =>
	set((state: any) => ({
		buffer: [
			...state.buffer,
			{ level, message, timestamp: new Date().toISOString() },
		].slice(-MAX_BUFFER),
	}));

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

			setSupabaseClient: (client) => set({ supabaseClient: client }),

			setMetadata: (metadata: InteractionMetadata) =>
				set({ interactionMetadata: metadata }),

			setSignature: (signature: InteractionSignature) =>
				set({ interactionSignature: signature }),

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

				//Validate Interaction Type
				if (!(eventName in interactionEvents)) {
					get().logLevel >= 3 &&
						console.error(`[LogStore] Invalid event name: "${eventName}"`);
					return;
				}

				// Validate Interaction Content
				const schema = interactionEvents[eventName as InteractionEventName];
				const result = schema.safeParse(content);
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

			pushInteractionQueue: async () => {
				const { trackingQueue, supabaseClient } = get();
				if (trackingQueue.length === 0) return;

				const batch = [...trackingQueue];
				set({ trackingQueue: [] });

				const { error: insertError } = await supabaseClient
					.from("interactions")
					.insert(batch)
					.select("event_id");

				if (insertError) {
					console.error(
						"[LogStore] pushInteractionQueue failed:",
						insertError.message,
						"code" in insertError ? (insertError as { code?: string }).code : undefined,
						"details" in insertError
							? (insertError as { details?: string }).details
							: undefined,
						"hint" in insertError
							? (insertError as { hint?: string }).hint
							: undefined,
					);
					set((state) => ({
						trackingQueue: [...batch, ...state.trackingQueue],
					}));
				}
			},

			initialize: () => {
				const existingInterval = get().flushInterval;
				if (existingInterval) clearInterval(existingInterval);

				const flushInterval = setInterval(() => {
					get().pushInteractionQueue();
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



			startHeartbeat: (checkHealth: () => string) => {
				// Always restart so remounts / effect replays cannot hit a no-op while
				// `heartbeatInterval` is still set, leaving heartbeats stopped forever.
				const existingHb = get().heartbeatInterval;
				if (existingHb) clearInterval(existingHb);

				const sendHeartbeat = async () => {

					const { interactionSignature, supabaseClient } = get();
					if (!interactionSignature?.device_id) return;

					const result = checkHealth();
					const isHealthy = result === "healthy";

					const { error: healthErr } = await supabaseClient
						.from("device_health")
						.insert({
							device_id: interactionSignature.device_id,
							location_id:
								LocationStore.getState().selectedLocation?.location_id || null,
							status: isHealthy ? "online" : "unhealthy",
							failure_reason: isHealthy ? null : result,
						});

					if (healthErr) {
						console.error("[LogStore] Health poll failed:", healthErr.message);
					}

					const { error: lastSeenErr } = await supabaseClient
						.from("devices")
						.update({ last_seen: new Date().toISOString() })
						.eq("device_id", interactionSignature.device_id);

					if (lastSeenErr) {
						console.error(
							"[LogStore] last_seen update failed:",
							lastSeenErr.message,
						);
					}

					if (!healthErr && !lastSeenErr) {
						console.log(
							"[LogStore] Heartbeat OK:",
							isHealthy ? "healthy" : result,
						);
					}
				};

				sendHeartbeat();
				const interval = setInterval(sendHeartbeat, HEARTBEAT_MS);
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
