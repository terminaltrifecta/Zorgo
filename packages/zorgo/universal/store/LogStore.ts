import { create } from "zustand";
import type { LogEntry, DeviceErrorInsert, AppSource } from "../interfaces";
import { supabase } from "../utils/supabase";

const MAX_BUFFER_SIZE = 30;
const ERROR_DEDUPE_WINDOW_MS = 60 * 1000;

interface LogContext {
	deviceId: string;
	franchiseId: number;
	appSource: AppSource;
	appVersion: string;
}

interface LogState {
	buffer: LogEntry[];
	context: LogContext | null;
	lastErrorSent: { message: string; timestamp: number } | null;

	info: (message: string) => void;
	warn: (message: string) => void;
	error: (message: string) => void;

	getLogSnapshot: () => LogEntry[];
	clearBuffer: () => void;
	setContext: (context: LogContext) => void;

	reportError: (error: Error, fatal: boolean) => Promise<void>;
}

export const useLogStore = create<LogState>()((set, get) => ({
	buffer: [],
	context: null,
	lastErrorSent: null,

	info: (message: string) => {
		const entry: LogEntry = {
			level: "info",
			message,
			timestamp: new Date().toISOString(),
		};
		set((state) => ({
			buffer: pushToBuffer(state.buffer, entry),
		}));
	},

	warn: (message: string) => {
		const entry: LogEntry = {
			level: "warn",
			message,
			timestamp: new Date().toISOString(),
		};
		set((state) => ({
			buffer: pushToBuffer(state.buffer, entry),
		}));
		console.warn(`[LogStore] ${message}`);
	},

	error: (message: string) => {
		const entry: LogEntry = {
			level: "error",
			message,
			timestamp: new Date().toISOString(),
		};
		set((state) => ({
			buffer: pushToBuffer(state.buffer, entry),
		}));
		console.error(`[LogStore] ${message}`);
	},

	getLogSnapshot: () => {
		return [...get().buffer];
	},

	clearBuffer: () => {
		set({ buffer: [] });
	},

	setContext: (context: LogContext) => {
		set({ context });
	},

	reportError: async (error: Error, fatal: boolean) => {
		const context = get().context;
		const errorMessage = error?.message ?? "Unknown error";
		const now = Date.now();
		const lastSent = get().lastErrorSent;

		if (lastSent?.message === errorMessage && now - lastSent.timestamp < ERROR_DEDUPE_WINDOW_MS) {
			return;
		}

		if (!context) {
			return;
		}

		const logSnapshot = get().getLogSnapshot();

		const errorPayload: DeviceErrorInsert = {
			device_id: context.deviceId,
			franchise_id: context.franchiseId,
			app_source: context.appSource,
			app_version: context.appVersion,
			error_message: errorMessage,
			payload: {
				stack_trace: error?.stack ?? "",
				log_history: logSnapshot,
			},
		};

		void fatal;
		const { error: insertError } = await supabase
			.from("device_errors")
			.insert(errorPayload);

		if (insertError) {
			console.error("[LogStore] Failed to report error:", insertError.message);
			return;
		}

		set({ lastErrorSent: { message: errorMessage, timestamp: now } });
	},
}));

function pushToBuffer(buffer: LogEntry[], entry: LogEntry): LogEntry[] {
	if (buffer.length >= MAX_BUFFER_SIZE) {
		return [...buffer.slice(1), entry];
	}
	return [...buffer, entry];
}

export const useLog = () => {
	const info = useLogStore((s) => s.info);
	const warn = useLogStore((s) => s.warn);
	const error = useLogStore((s) => s.error);
	return { info, warn, error };
};

export const useLogSnapshot = () => useLogStore((s) => s.getLogSnapshot);
export const useReportError = () => useLogStore((s) => s.reportError);

export default useLogStore;
