import { create } from "zustand";
import { devtools } from "zustand/middleware";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase as universalSupabase } from "../utils/supabase";
import type { LogEntry, AppSource } from "../interfaces";
import {
	InteractionContent,
	InteractionMetadata,
	InteractionSchema,
	InteractionSignature,
} from "../schemas";
import { LocationStore } from ".";

interface LogState {
	logLevel: number;

	buffer: LogEntry[];

	interactionMetadata?: InteractionMetadata; // used for unchanging aspects of the device. these are stored within a jsonb column in the interactions table
	interactionSignature?: InteractionSignature; // used for important aspects on the interaction's identification. these are stored in native columns

	lastErrorSent: { message: string; timestamp: number } | null;
	supabaseClient: SupabaseClient; // devices are going to have different supabase clients than websites
	heartbeatInterval: ReturnType<typeof setInterval> | null;

	setSupabaseClient: (client: SupabaseClient) => void;
	setMetadata: (metadata: InteractionMetadata) => void;
	setSignature: (signature: InteractionSignature) => void;

	info: (message: string) => void;
	warn: (message: string) => void;
	error: (message: string) => void;
	getLogSnapshot: () => LogEntry[];

	/**
	 * Tracks an event in our interactions table. Make sure that metadata & signature are set in the store before calling this function.
	 * @param eventName - The name of the event to track.
	 * @param content - The content of the event to track.
	 * @returns
	 */
	track: (eventName: string, content: InteractionContent) => Promise<void>;

	/**
	 * Reports an error to the server for diagnostic information.
	 * @param error
	 * @param critical - whether the error is detrimental to the operation of the device.
	 * @returns
	 */
	reportError: (error: Error, critical?: boolean) => Promise<void>;

	startHeartbeat: (checkHealth: () => string) => void;
	stopHeartbeat: () => void;
}

const MAX_BUFFER = 30;
const DEDUPE_WINDOW_MS = 60_000;
const HEARTBEAT_MS = 120_000;

const push = (set: any, level: LogEntry["level"], message: string) =>
	set((state: any) => ({
		buffer: [...state.buffer, { level, message, timestamp: new Date().toISOString() }].slice(-MAX_BUFFER),
	}));

const useLogStore = create<LogState>()(
	devtools(
		(set, get) => ({
			logLevel: 1,

			buffer: [],
			lastErrorSent: null,
			supabaseClient: universalSupabase,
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

				await get().track("system_error", {
					message: errorMessage,
					stack_trace: error.stack || null,
					log_history: logSnapshot,
					critical: critical || false || true,
				});

				set({ lastErrorSent: { message: errorMessage, timestamp: now } });
			},

			track: async (eventName: string, content: InteractionContent) => {
				const { interactionSignature, interactionMetadata, supabaseClient } =
					get();

				// ensured metadata is properly set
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

				const interaction = InteractionSchema.parse({
					event_name: eventName,
					timestamp: new Date().toISOString(),
					...interactionSignature,
					properties: {
						metadata: interactionMetadata,
						content: content,
					},
				});

				const { error: insertError } = await supabaseClient
					.from("interactions")
					.insert(interaction);
				if (insertError && get().logLevel >= 1) {
					console.error("[LogStore] track insert failed:", insertError.message);
				}
			},

			startHeartbeat: (
				checkHealth: () => string
			) => {
				if (get().heartbeatInterval) return;

				const sendHeartbeat = async () => {
					const { interactionSignature, supabaseClient } = get();
					if (!interactionSignature?.device_id) return;

					const result = checkHealth();
					const isHealthy = result === "healthy";

					const { error: healthErr } = await supabaseClient
						.from("device_health")
						.insert({
							device_id: interactionSignature.device_id,
							location_id: LocationStore.getState().selectedLocation?.location_id || null,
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
						console.error("[LogStore] last_seen update failed:", lastSeenErr.message);
					}

					if (!healthErr && !lastSeenErr) {
						console.log("[LogStore] Heartbeat OK:", isHealthy ? "healthy" : result);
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
