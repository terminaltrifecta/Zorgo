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

/** LogStore is universal — avoid static react-native / native-only imports at module load. */
function isNativeConnectivityRuntime(): boolean {
	try {
		// eslint-disable-next-line @typescript-eslint/no-require-imports
		const { Platform } = require("react-native") as typeof import("react-native");
		return Platform.OS === "android" || Platform.OS === "ios";
	} catch {
		return false;
	}
}

interface LogState {
	logLevel: number;

	buffer: LogEntry[];
	context: LogContext | null;
	connectivityStatus: ConnectivityStatus;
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
	runConnectivityCheck: () => Promise<void>;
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
			connectivityStatus: DEFAULT_CONNECTIVITY_STATUS,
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

			runConnectivityCheck: async () => {
				if (!isNativeConnectivityRuntime()) {
					// Universal / web / Node: skip NetInfo, Bluetooth, PrinterStore, native DeviceStore.
					// Heartbeat + last_seen still run via startHeartbeat when context exists.
					return;
				}

				const previous = get().connectivityStatus;
				const { context, supabaseClient } = get();
				let wifi = false;
				let internet: boolean | null = null;
				let bluetooth = false;

				try {
					const { default: NetInfo } = await import(
						"@react-native-community/netinfo"
					);
					const networkState = await NetInfo.fetch();
					wifi = Boolean(
						networkState.isConnected && networkState.type === "wifi",
					);
					if (networkState.isInternetReachable === true) {
						internet = true;
					} else if (networkState.isInternetReachable === false) {
						internet = false;
					} else {
						internet = null;
					}
				} catch {
					// Keep defaults and let transition logging handle changes.
				}

				try {
					// eslint-disable-next-line @typescript-eslint/no-require-imports
					const { NativeModules } = require("react-native") as typeof import("react-native");
					const AndroidBluetoothPrinterModule = NativeModules
						.AndroidBluetoothPrinterModule as
						| {
								getAdapterState: () => Promise<{
									enabled: boolean;
									available: boolean;
								}>;
						  }
						| undefined;
					if (AndroidBluetoothPrinterModule?.getAdapterState) {
						const adapterState =
							await AndroidBluetoothPrinterModule.getAdapterState();
						bluetooth = Boolean(
							adapterState?.available && adapterState?.enabled,
						);
					}
				} catch {
					bluetooth = false;
				}

				// "API" / Server icon: device registered in app state AND Supabase responds for this device.
				// (Not the same as raw DB uptime — RLS/auth/network failures will show red.)
				let deviceVerified = false;
				try {
					const { default: useDeviceStore } = await import(
						"../../native/store/DeviceStore"
					);
					deviceVerified = useDeviceStore.getState().status === "verified";
				} catch {
					deviceVerified = false;
				}

				let supabaseReachable = true;
				if (context?.deviceId) {
					const { error } = await supabaseClient
						.from("devices")
						.select("device_id")
						.eq("device_id", context.deviceId)
						.maybeSingle();
					supabaseReachable = !error;
				}

				const api = deviceVerified && supabaseReachable;

				const nextStatus: ConnectivityStatus = {
					wifi,
					internet,
					bluetooth,
					api,
					lastChecked: new Date().toISOString(),
				};

				set({ connectivityStatus: nextStatus });

				if (
					(previous.wifi && !nextStatus.wifi) ||
					(previous.internet === true && nextStatus.internet === false)
				) {
					get().warn("[Connectivity] Network lost");
				}
				if (previous.api && !nextStatus.api) {
					get().error("[Connectivity] API unreachable");
				}

				try {
					const { default: usePrintStore } = await import(
						"../../native/store/PrinterStore"
					);
					await usePrintStore.getState().checkPrinterConnectivity();
				} catch (error) {
					get().warn(
						`[Connectivity] Printer connectivity check failed: ${String(error)}`,
					);
				}
			},

			startHeartbeat: () => {
				if (get().heartbeatInterval) return;

				const sendHeartbeat = async () => {
					const { context, supabaseClient } = get();
					await get().runConnectivityCheck();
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
