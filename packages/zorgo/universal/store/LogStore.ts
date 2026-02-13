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
	setContext: (context: LogContext) => void;

	info: (message: string) => void;
	warn: (message: string) => void;
	error: (message: string) => void;
	getLogSnapshot: () => LogEntry[];

	reportError: (error: Error) => Promise<void>;
	startHeartbeat: () => void;
	stopHeartbeat: () => void;
}

const MAX_BUFFER = 30;
const DEDUPE_WINDOW_MS = 60_000;
const HEARTBEAT_MS = 120_000;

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

			setContext: (context) => set({ context }),

			info: (message) => {
				set((state) => ({
					buffer: [
						...state.buffer,
						{ level: "info", message, timestamp: new Date().toISOString() },
					].slice(-MAX_BUFFER) as LogEntry[],
				}));
			},

			warn: (message) => {
				set((state) => ({
					buffer: [
						...state.buffer,
						{ level: "warn", message, timestamp: new Date().toISOString() },
					].slice(-MAX_BUFFER) as LogEntry[],
				}));
			},

			error: (message) => {
				set((state) => ({
					buffer: [
						...state.buffer,
						{ level: "error", message, timestamp: new Date().toISOString() },
					].slice(-MAX_BUFFER) as LogEntry[],
				}));
			},

			getLogSnapshot: () => [...get().buffer],

			reportError: async (error: Error) => {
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

			startHeartbeat: () => {
				if (get().heartbeatInterval) return;

				const sendHeartbeat = async () => {
					const { context, supabaseClient } = get();
					if (!context?.deviceId) return;

					await supabaseClient
						.from("devices")
						.update({ last_seen: new Date().toISOString() })
						.eq("device_id", context.deviceId);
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
