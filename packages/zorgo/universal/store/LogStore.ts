import { create } from "zustand";
import { devtools } from "zustand/middleware";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase as universalSupabase } from "../utils/supabase";
import type { LogEntry, AppSource } from "../interfaces";

interface LogContext {
	deviceId: number;
	locationId: number;
	appSource: AppSource;
	appVersion: string;
}

interface LogState {
	logLevel: number;

	buffer: LogEntry[];
	context: LogContext | null;
	lastErrorSent: { message: string; timestamp: number } | null;
	supabaseClient: SupabaseClient;
	heartbeatInterval: ReturnType<typeof setInterval> | null;

	setSupabaseClient: (client: SupabaseClient) => void;
	setContext: (context: LogContext, checkHealth?: () => string) => void;

	info: (message: string) => void;
	warn: (message: string) => void;
	error: (message: string) => void;
	getLogSnapshot: () => LogEntry[];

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
			context: null,
			lastErrorSent: null,
			supabaseClient: universalSupabase,
			heartbeatInterval: null,

			setSupabaseClient: (client) => set({ supabaseClient: client }),

			setContext: (context, checkHealth?) => {
			set({ context });
			if (checkHealth) {
				get().startHeartbeat(checkHealth);
			}
		},

		info: (message) => push(set, "info", message),
		warn: (message) => push(set, "warn", message),
		error: (message) => push(set, "error", message),

			getLogSnapshot: () => [...get().buffer],

			reportError: async (error: Error, critical = false) => {
				const { context, lastErrorSent, supabaseClient } = get();
				const errorMessage = error?.message ?? "Unknown error";
				const now = Date.now();

				if (
					lastErrorSent?.message === errorMessage &&
					now - lastErrorSent.timestamp < DEDUPE_WINDOW_MS
				) {
					return;
				}

				if (!context) return;

				const logSnapshot = get().getLogSnapshot();

				const { error: insertError } = await supabaseClient
					.from("device_errors")
					.insert({
						device_id: context.deviceId,
						location_id: context.locationId,
						app_source: context.appSource,
						app_version: context.appVersion,
						error_message: errorMessage,
						critical,
						payload: {
							stack_trace: error?.stack ?? "",
							log_history: logSnapshot,
						},
					});

				if (insertError) {
					console.error(
						"[LogStore] Failed to report error:",
						insertError.message,
					);
					return;
				}

				set({ lastErrorSent: { message: errorMessage, timestamp: now } });
			},

			startHeartbeat: (checkHealth: () => string) => {
				if (get().heartbeatInterval) return;

				const sendHeartbeat = async () => {
					const { context, supabaseClient } = get();
					if (!context?.deviceId) return;

					const result = checkHealth();
					const isHealthy = result === "healthy";

					const { error: healthErr } = await supabaseClient
						.from("device_health")
						.insert({
							device_id: context.deviceId,
							location_id: context.locationId,
							status: isHealthy ? "online" : "unhealthy",
							failure_reason: isHealthy ? null : result,
						});

					if (healthErr) {
						console.error("[LogStore] Health poll failed:", healthErr.message);
					}

					const { error: lastSeenErr } = await supabaseClient
						.from("devices")
						.update({ last_seen: new Date().toISOString() })
						.eq("device_id", context.deviceId);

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
