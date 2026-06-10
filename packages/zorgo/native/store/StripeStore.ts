import { create } from "zustand";
import { createJSONStorage, devtools, persist } from "zustand/middleware";
import type {
	CommonError as CommonErrorType,
	PaymentMethod as PaymentMethodType,
	Reader,
	PaymentIntent,
	StripeError
} from "@stripe/stripe-terminal-react-native";
import { API_BASE_URL } from "../../universal/constants";
import { Order } from "../../universal/interfaces";
import { router } from "expo-router";
import useCartStore from "../../universal/store/CartStore";
import { Platform } from "react-native";
import {
	ensureAndroidBlePermissions,
	ensureAndroidLocationServicesEnabled,
	showAndroidLocationSettingsGuidanceForTerminal,
} from "../utils/androidBlePermissions";
import { TerminalInstance } from "../utils";
import LocationStore from "../../universal/store/LocationStore";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getAuthHeaders } from "../../universal/utils/misc";
import { supabase } from "../utils/supabase";
import LogStore from "../../universal/store/LogStore";
import { trackPosTelemetry } from "../../universal/utils/trackPosTelemetry";
import {
	buildSignal,
	type BuildHealthSignalOptions,
} from "../../universal/deviceHealth";
import {
	POS_SIGNALS,
	type PosSignalKey,
} from "../../universal/posHealthChecks";

let CommonError: any = { Canceled: "Canceled" };
let PaymentMethod: any;
const USB_DISCOVERY_TIMEOUT_MS = 5000;
const BLUETOOTH_DISCOVERY_TIMEOUT_MS = 10000;
const RAPID_RETRY_DELAY_MS = 1500;
const DISCONNECT_RECOVERY_DELAY_MS = 750;
const MAX_CONSECUTIVE_DISCOVERY_LOOPS = 10;
let scheduledRecoveryTimer: ReturnType<typeof setTimeout> | null = null;
let activeTerminal: TerminalInstance | null = null;
const MAX_READER_DIAGNOSTIC_EVENTS = 40;

type PaymentFailurePhase =
	| "create_payment_intent"
	| "retrieve_payment_intent"
	| "collect_payment_method"
	| "confirm_payment_intent"
	| "unexpected";

export interface PaymentFailureDetails {
	message: string;
	code?: string | null;
	declineCode?: string | null;
	type?: string | null;
	phase: PaymentFailurePhase;
	orderId?: number;
	paymentIntentId?: string | null;
	readerSerialNumber?: string | null;
	amountCents?: number | null;
	createdAt: string;
	raw?: Record<string, unknown> | null;
}

function stringifyError(error: unknown): string {
	if (error instanceof Error && error.message) return error.message;
	if (typeof error === "string") return error;
	if (
		error &&
		typeof error === "object" &&
		"message" in error &&
		typeof (error as { message?: unknown }).message === "string"
	) {
		return (error as { message: string }).message;
	}
	return "Payment failed";
}

function serializeError(error: unknown): Record<string, unknown> | null {
	if (!error || typeof error !== "object") return null;
	try {
		return JSON.parse(JSON.stringify(error)) as Record<string, unknown>;
	} catch {
		return null;
	}
}

function buildPaymentFailureDetails(
	error: unknown,
	phase: PaymentFailurePhase,
	context: {
		orderId?: number;
		paymentIntentId?: string | null;
		readerSerialNumber?: string | null;
		amountCents?: number | null;
	},
): PaymentFailureDetails {
	const maybeStripeError = error as {
		message?: string;
		code?: string;
		declineCode?: string;
		decline_code?: string;
		type?: string;
	};
	return {
		message: stringifyError(error),
		code: maybeStripeError?.code ?? null,
		declineCode:
			maybeStripeError?.declineCode ?? maybeStripeError?.decline_code ?? null,
		type: maybeStripeError?.type ?? null,
		phase,
		orderId: context.orderId,
		paymentIntentId: context.paymentIntentId ?? null,
		readerSerialNumber: context.readerSerialNumber ?? null,
		amountCents: context.amountCents ?? null,
		createdAt: new Date().toISOString(),
		raw: serializeError(error),
	};
}

if (Platform.OS !== "web") {
	try {
		const StripeTerminal = require("@stripe/stripe-terminal-react-native");
		CommonError = StripeTerminal.CommonError;
		PaymentMethod = StripeTerminal.PaymentMethod;
	} catch (e) {
		console.warn("Failed to load Stripe Terminal SDK:", e);
	}
}

// all the functions in this file will take the terminal reference as a parameter so that they can hide all the logic while obeying the rules of hooks + sdk
interface StripeStore {
	readerDiagnostics: {
		timestamp: string;
		level: "info" | "warn" | "error";
		event: string;
		detail: string;
		context?: Record<string, string | number | boolean | null>;
	}[];

	logLevel: number;

	// simulated states
	simulated: boolean;
	simulatedCard: string | null;
	setSimulatedCard: (card?: string) => void;

	connectedReader: Reader.Type | null;
	readers: Reader.Type[];
	isConnecting: boolean; // Track when we're actively connecting
	activeDiscoveryMethod: Reader.DiscoveryMethod | null;
	readerDiscoveryMethods: Record<string, Reader.DiscoveryMethod>; // maps serialNumber -> discoveryMethod

	connectionStatus: Reader.ConnectionStatus | null;
	consecutiveDiscoveryLoops: number;
	nextAutomaticDiscoveryAt: number | null;
	state: // displays non-mutually exclusive states
	| "initializing"
	| "rebooting"
	| "discovering"
	| "updating"
	| "healthy"
	| "mustSelectReader"
	| null;
	lastEvent?: string; // used for logging actions
	paymentStatus: PaymentIntent.Status | "failed" | null;
	isCollecting: boolean;
	setIsCollecting: (val: boolean) => void;

	error: string | null;
	lastPaymentFailure: PaymentFailureDetails | null;

	// reader states information
	updateRequired: boolean;
	updateProgress: number | null; // where 0 is no progress and 1 is finished

	// functions that zorgo handles
	initialize: (terminal: TerminalInstance) => Promise<void>;
	discoverReaders: (
		terminal: TerminalInstance,
		options?: {
			initiatedByUser?: boolean;
			source?: string;
		},
	) => Promise<void>;
	connectToReader: (
		reader: Reader.Type,
		terminal: TerminalInstance,
	) => Promise<void>;
	cancelDiscovering: (terminal: TerminalInstance) => Promise<void>;
	disconnectReader: (terminal: TerminalInstance) => Promise<void>;
	rebootReader: (terminal: TerminalInstance) => Promise<void>;
	fixStaleConnections: (terminal: TerminalInstance, caller?: string) => Promise<void>;
	resetSDK: (terminal: TerminalInstance) => Promise<void>;
	setError: (
		message: string | null,
		terminal?: TerminalInstance,
		stripeError?: StripeError,
		options?: { suppressConsole?: boolean },
	) => void;
	updateReader: (terminal: TerminalInstance) => Promise<void>;

	legacyCollectPayment: (terminal: TerminalInstance) => Promise<void>;
	legacyGetOrderPaymentIntent: (order: Order) => Promise<string>;

	collectPayment: (terminal: TerminalInstance) => Promise<void>;
	collectPaymentForOrder: (
		terminal: TerminalInstance,
		orderId: number,
		tipAmount?: number,
		preCreatedClientSecret?: string,
	) => Promise<void>;
	simulatePayment: (
		result: "fail" | "success",
		terminal: TerminalInstance,
	) => Promise<void>;
	setPaymentStatus: (status: PaymentIntent.Status | null) => void;
	clearPaymentFailure: () => void;
	recordPaymentFailure: (details: PaymentFailureDetails) => Promise<void>;
	setLogLevel: (level: number) => void;
	clearReaderDiagnostics: () => void;
	pushReaderDiagnostic: (
		level: "info" | "warn" | "error",
		event: string,
		detail: string,
		context?: Record<string, string | number | boolean | null>,
	) => void;
	resetDiscoveryLoop: (reason?: string) => void;

	// providers from our backend
	createOrder: (order: Order) => Promise<number>;
	getOrderPaymentIntent: (
		orderId: number,
		tipAmount?: number,
		paymentAmountCents?: number,
	) => Promise<{
		clientSecret: string;
		remainingBalance?: number;
		/** PI amount in cents (subtotal + tax + tip − discount); for terminal display */
		chargeTotal?: number;
	}>;
	getConnectionToken: () => Promise<string>;
	getStripeConnectedReader: (
		terminal: TerminalInstance,
	) => Promise<string | null>;

	// persisted reader selection
	lastConnectedReaderSerial: string | null;
	lastConnectedDiscoveryMethod: string | null;

	setLastConnectedReader: (
		serial: string | null,
		discoveryMethod?: string | null,
	) => void;

	/**
	 * Incremented on disconnect/reconnect failures for diagnostics and any
	 * remaining observers outside the store. Recovery is now driven in-store.
	 */
	reconnectTrigger: number;

	// callbacks from the sdk
	onUpdateDiscoveredReaders: (readers: Reader.Type[]) => void;
	onChangeConnectionStatus: (status: Reader.ConnectionStatus) => void;
	onAvailableUpdate: (update: Reader.SoftwareUpdate) => void;
	onUpdateProgress: (progress: string) => void;
	onDidFinishInstallingUpdate: (error: any) => void;
	onDidStartInstallingUpdate: (update: Reader.SoftwareUpdate) => void;
	onDidDisconnect: (reason?: Reader.DisconnectReason) => void;
	onDidStartReaderReconnect: (
		reader: Reader.Type,
		reason?: Reader.DisconnectReason,
	) => void;
	onDidSucceedReaderReconnect: (reader: Reader.Type) => void;
	onDidFailReaderReconnect: (reader: Reader.Type) => void;
}

const initialState = {
	logLevel: __DEV__ ? 3 : 0, // keep dev logs minimal to reduce bridge churn
	simulated: false,
	simulatedCard: null,
	connectedReader: null,
	readers: [],
	isDiscovering: false,
	isConnecting: false,
	activeDiscoveryMethod: null,
	readerDiscoveryMethods: {} as Record<string, Reader.DiscoveryMethod>,
	readerDiagnostics: [] as StripeStore["readerDiagnostics"],
	lastConnectedReaderSerial: null as string | null,
	lastConnectedDiscoveryMethod: null as string | null,
	connectionStatus: "notConnected" as Reader.ConnectionStatus,
	consecutiveDiscoveryLoops: 0,
	nextAutomaticDiscoveryAt: null as number | null,
	state: null,
	error: null,
	lastPaymentFailure: null,
	paymentIntent: null,
	updateRequired: false,
	updateProgress: null,
	paymentStatus: null,
	isCollecting: false,
	reconnectTrigger: 0,
};

function emitReaderSignal(
	signalKey: PosSignalKey,
	options: BuildHealthSignalOptions = {},
) {
	void LogStore.getState().trackHealthSignal(
		buildSignal(signalKey, POS_SIGNALS[signalKey], options),
	);
}

function clearScheduledReaderRecovery() {
	if (scheduledRecoveryTimer) {
		clearTimeout(scheduledRecoveryTimer);
		scheduledRecoveryTimer = null;
	}
}

function recordReaderDiagnostic(
	level: "info" | "warn" | "error",
	event: string,
	detail: string,
	context?: Record<string, string | number | boolean | null>,
) {
	useStripeStore.getState().pushReaderDiagnostic(level, event, detail, context);
}

function resetDiscoveryLoopCounter(reason: string) {
	const store = useStripeStore.getState();
	const previousLoops = store.consecutiveDiscoveryLoops;
	if (previousLoops === 0) return;

	recordReaderDiagnostic(
		"info",
		"discovery_loop_reset",
		"Resetting automatic discovery loop counter",
		{ reason, previousLoops },
	);
	store.resetDiscoveryLoop(reason);
}

function getAutomaticDiscoveryBackoffMs(nextAttemptNumber: number) {
	return 2 ** nextAttemptNumber * 1000;
}

function scheduleReaderRecovery(
	terminal: TerminalInstance,
	reason: string,
	delayMs = RAPID_RETRY_DELAY_MS,
) {
	activeTerminal = terminal;
	clearScheduledReaderRecovery();
	const {
		consecutiveDiscoveryLoops,
		nextAutomaticDiscoveryAt,
	} = useStripeStore.getState();
	if (consecutiveDiscoveryLoops >= MAX_CONSECUTIVE_DISCOVERY_LOOPS) {
		recordReaderDiagnostic(
			"warn",
			"recovery_not_scheduled_limit_reached",
			"Skipping scheduled reader recovery because the automatic discovery limit was reached",
			{
				reason,
				consecutiveLoops: consecutiveDiscoveryLoops,
				maxConsecutiveLoops: MAX_CONSECUTIVE_DISCOVERY_LOOPS,
			},
		);
		return;
	}

	const backoffDelayMs = nextAutomaticDiscoveryAt == null
		? getAutomaticDiscoveryBackoffMs(consecutiveDiscoveryLoops + 1)
		: Math.max(0, nextAutomaticDiscoveryAt - Date.now());
	const effectiveDelayMs = Math.max(delayMs, backoffDelayMs);
	recordReaderDiagnostic(
		"warn",
		"recovery_scheduled",
		"Scheduling another reader recovery attempt",
		{
			reason,
			delayMs: effectiveDelayMs,
			backoffDelayMs,
		},
	);
	scheduledRecoveryTimer = setTimeout(() => {
		scheduledRecoveryTimer = null;
		void (async () => {
			const store = useStripeStore.getState();
			if (!terminal || terminal.getIsInitialized?.() !== true) return;

			await store.fixStaleConnections(terminal, `recovery:${reason}`);

			const { connectedReader, isConnecting, state } = useStripeStore.getState();
			if (connectedReader || isConnecting || state === "discovering") {
				recordReaderDiagnostic(
					"info",
					"recovery_skipped",
					"Skipping scheduled recovery because the store is already busy",
					{
						hasConnectedReader: Boolean(connectedReader),
						isConnecting,
						state,
					},
				);
				return;
			}

			await store.discoverReaders(terminal, {
				source: `scheduled_recovery:${reason}`,
			});
		})().catch((error) => {
			recordReaderDiagnostic(
				"error",
				"recovery_failed",
				String(error),
			);
			console.warn("[StripeStore] scheduled recovery failed", error);
		});
	}, effectiveDelayMs);
}

const useStripeStore = create<StripeStore>()(
	persist(
		devtools((set, get) => ({
			...initialState,

			setLogLevel: (level: number) => set({ logLevel: level }),
			clearReaderDiagnostics: () => set({ readerDiagnostics: [] }),
			pushReaderDiagnostic: (level, event, detail, context) => {
				const entry = {
					timestamp: new Date().toISOString(),
					level,
					event,
					detail,
					context,
				};
				set((state) => ({
					readerDiagnostics: [
						entry,
						...state.readerDiagnostics,
					].slice(0, MAX_READER_DIAGNOSTIC_EVENTS),
				}));

				if (level === "error") {
					console.error("[StripeDiagnostics]", event, detail, context ?? {});
				} else if (level === "warn") {
					console.warn("[StripeDiagnostics]", event, detail, context ?? {});
				} else if (get().logLevel <= 1) {
					console.log("[StripeDiagnostics]", event, detail, context ?? {});
				}
			},
			resetDiscoveryLoop: () =>
				set({
					consecutiveDiscoveryLoops: 0,
					nextAutomaticDiscoveryAt: null,
				}),

			setLastConnectedReader: (
				serial: string | null,
				discoveryMethod: string | null = null,
			) => {
				set({
					lastConnectedReaderSerial: serial,
					lastConnectedDiscoveryMethod: discoveryMethod,
				});
			},

			/**
			 * Dual-purpose error handler
			 * - Pass string: sets error and state to "error"
			 * - Pass null: clears error and re-initializes if terminal provided
			 */
			setError: (message: string | null, terminal?: TerminalInstance, StripeError?: StripeError) => {
				if (message === null) {
					set({ error: null });
					recordReaderDiagnostic("info", "error_cleared", "Cleared Stripe reader error");
				} else {
					recordReaderDiagnostic("error", "error_set", message, {
						stripeErrorCode: (StripeError as { code?: string } | undefined)?.code ?? null,
					});
					if (get().logLevel <= 3) {
						console.error("Stripe error:", message);
					}
					LogStore.getState().error("[Stripe] " + message);
					set({ error: message });
					LogStore.getState().reportError(new Error(message), true);
				}
			},

			clearPaymentFailure: () => set({ lastPaymentFailure: null }),

			recordPaymentFailure: async (details: PaymentFailureDetails) => {
				set({
					lastPaymentFailure: details,
					error: details.message,
					paymentStatus: "failed",
				});
				LogStore.getState().error(
					`[StripePaymentFailure] ${details.phase}: ${details.message}`,
				);
				if (get().logLevel <= 3) {
					console.error("[StripePaymentFailure]", details);
				}

				try {
					const headers = await getAuthHeaders();
					await fetch(`${API_BASE_URL}/pos-payment-failures`, {
						method: "POST",
						headers,
						body: JSON.stringify(details),
					});
				} catch (reportError) {
					console.error(
						"[StripePaymentFailure] Failed to report backend payment failure:",
						reportError,
					);
				}
			},

			/**
			 * This function will initialize the readers and store them in the readers array.
			 * It will also serve as the sole determiner of the the "healthy" state. Think of this as an "everything" check.
			 */
			initialize: async (terminal: TerminalInstance) => {
				activeTerminal = terminal;
				LogStore.getState().info("[Stripe] Initializing");
				set({ lastEvent: "initialize", state: "initializing" });
				recordReaderDiagnostic(
					"info",
					"initialize_started",
					"Initializing Stripe Terminal reader state",
					{
						terminalInitialized: terminal.getIsInitialized(),
						lastConnectedReaderSerial: get().lastConnectedReaderSerial,
					},
				);

				if (terminal.getIsInitialized() === false) {
					await terminal.initialize();
					recordReaderDiagnostic(
						"info",
						"terminal_initialized",
						"Stripe Terminal SDK initialize() completed",
					);
				}


				/*
				when we rapidly refresh an app (like if we're developing), i found that there is a weird bug where the stripe sdk
				can get stuck running a command from before a refresh. clearing any stale connection attempts
				and old connection tokens prevents the sdk from freezing
				*/



				await get().fixStaleConnections(terminal, "initialize");

				const currentReader = get().connectedReader;
				if (currentReader) {
					recordReaderDiagnostic(
						"info",
						"initialize_reader_present",
						"Initialization found a connected reader",
						{ serialNumber: currentReader.serialNumber },
					);
					if (get().logLevel <= 1) {
						console.log(
							"Initialize found connected reader, setting state to healthy",
						);
					}
					set({ state: "healthy" });
					return;
				}

				// No active reader – automatically discover and prefer last used reader.
				if (get().logLevel <= 1) {
					console.log(
						"[StripeStore] No active reader on initialize; auto-discovering.",
					);
				}
				recordReaderDiagnostic(
					"info",
					"initialize_autodiscover",
					"No connected reader found during initialize; starting discovery",
				);
				await get().discoverReaders(terminal, { source: "initialize" });
			},


			resetSDK: async (terminal: TerminalInstance) => {
				activeTerminal = terminal;
				set({ lastEvent: "resetSDK", state: "initializing" });
				recordReaderDiagnostic(
					"warn",
					"sdk_reset_started",
					"Resetting Stripe Terminal SDK state",
				);

				if (get().logLevel <= 1) {
					console.log("[StripeStore] Resetting SDK state...");
				}

				try {
					// Get current SDK status for logging
					let currentStatus: string = "unknown";
					try {
						currentStatus = await terminal.getConnectionStatus();
						recordReaderDiagnostic(
							"info",
							"sdk_status_snapshot",
							"Captured current SDK connection status before reset",
							{ currentStatus },
						);
						if (get().logLevel <= 1) {
							console.log("[StripeStore] Current SDK status:", currentStatus);
						}
					} catch {
						// Ignore
					}

					// Cancel any in-progress discovery first
					try {
						await terminal.cancelDiscovering();
						if (get().logLevel <= 1) {
							console.log("[StripeStore] Cancelled discovery");
						}
					} catch (e) {
						if (get().logLevel <= 1) {
							console.log("[StripeStore] cancelDiscovering:", e);
						}
					}

					// Cancel any in-progress reconnection attempt (handles "connecting" state)
					try {
						await terminal.cancelReaderReconnection();
						if (get().logLevel <= 1) {
							console.log("[StripeStore] Cancelled reader reconnection");
						}
					} catch (e) {
						if (get().logLevel <= 1) {
							console.log("[StripeStore] cancelReaderReconnection:", e);
						}
					}

					// Always try to disconnect - the SDK may have a stale connection
					// regardless of what getConnectionStatus reports
					try {
						await terminal.disconnectReader();
						if (get().logLevel <= 1) {
							console.log("[StripeStore] Disconnected reader");
						}
					} catch (e) {
						if (get().logLevel <= 1) {
							console.log("[StripeStore] disconnectReader:", e);
						}
					}

					// Clear SDK cached credentials - critical for switching modes/locations
					try {
						await terminal.clearCachedCredentials();
						if (get().logLevel <= 1) {
							console.log("[StripeStore] Cleared cached credentials");
						}
					} catch (e) {
						if (get().logLevel <= 1) {
							console.log("[StripeStore] clearCachedCredentials:", e);
						}
					}

					// Reset store state
					set({
						connectedReader: null,
						readers: [],
						connectionStatus: "notConnected",
						state: null,
						error: null,
						paymentStatus: null,
					});


					if (get().logLevel <= 1) {
						console.log("[StripeStore] SDK reset complete");
					}
					recordReaderDiagnostic(
						"warn",
						"sdk_reset_completed",
						"Stripe Terminal SDK reset completed",
					);
				} catch (error) {
					recordReaderDiagnostic(
						"error",
						"sdk_reset_failed",
						String(error),
					);
					if (get().logLevel <= 3) {
						console.error("[StripeStore] Error resetting SDK:", error);
					}
				}
			},

			fixStaleConnections: async (terminal: TerminalInstance, caller?: string) => {
				activeTerminal = terminal;
				if (terminal.getIsInitialized?.() === false) {
					recordReaderDiagnostic(
						"warn",
						"stale_connection_check_skipped",
						"Skipping stale connection check because the terminal is not initialized",
						{ caller: caller ?? null },
					);
					return;
				}
				let sdkConnectedReader: Reader.Type | null = null;
				try {
					sdkConnectedReader = await terminal.getConnectedReader();
				} catch {
					recordReaderDiagnostic(
						"warn",
						"stale_connection_check_failed",
						"Could not read connected reader from Stripe SDK",
						{ caller: caller ?? null },
					);
					return;
				}

				const { connectedReader } = get();
				if (get().logLevel <= 1) {
					console.log(
						"[StripeStore] fixStaleConnections called",
						"\nStore reader:",
						connectedReader?.serialNumber,
						"\nSDK reader:",
						sdkConnectedReader?.serialNumber,
						"\ncaller:",
						caller,
					);
				}

				set({ readers: sdkConnectedReader ? [sdkConnectedReader] : [] });
				set({ connectedReader: sdkConnectedReader });
				recordReaderDiagnostic(
					"info",
					"stale_connection_synced",
					"Synced store reader state with Stripe SDK",
					{
						caller: caller ?? null,
						storeReaderSerial: connectedReader?.serialNumber ?? null,
						sdkReaderSerial: sdkConnectedReader?.serialNumber ?? null,
					},
				);
			},

			/**
			 * Discovers readers with USB prioritized over Bluetooth.
			 * On Android, attempts a short USB scan first. If USB readers are found,
			 * auto-connects or prompts selection without ever starting Bluetooth.
			 * Falls back to Bluetooth on iOS or when no USB readers are found.
			 */
			discoverReaders: async (
				terminal: TerminalInstance,
				options?: { initiatedByUser?: boolean; source?: string },
			) => {
				activeTerminal = terminal;
				const initiatedByUser = options?.initiatedByUser === true;
				const source = options?.source ?? (initiatedByUser ? "user" : "automatic");

				if (initiatedByUser) {
					resetDiscoveryLoopCounter(`manual:${source}`);
				}

				if (terminal.getIsInitialized() === false) {
					await terminal.initialize();
					await get().discoverReaders(terminal, options);
					return;
				}

				const {
					connectedReader,
					isConnecting,
					activeDiscoveryMethod,
					state: readerState,
				} = get();
				if (
					connectedReader ||
					isConnecting ||
					activeDiscoveryMethod != null ||
					readerState === "discovering"
				) {
					recordReaderDiagnostic(
						"warn",
						"discovery_skipped_busy",
						"Skipped discovery because the SDK is already connected, connecting, or discovering",
						{
							connectedReaderSerial: connectedReader?.serialNumber ?? null,
							isConnecting,
							activeDiscoveryMethod: activeDiscoveryMethod ?? null,
							state: readerState ?? null,
						},
					);
					if (get().logLevel <= 1) {
						console.log(
							"[StripeStore] Skipping discovery because the SDK is busy.",
						);
					}
					return;
				}

				if (!initiatedByUser) {
					const now = Date.now();
					const { consecutiveDiscoveryLoops, nextAutomaticDiscoveryAt } = get();
					if (
						nextAutomaticDiscoveryAt != null &&
						now < nextAutomaticDiscoveryAt
					) {
						recordReaderDiagnostic(
							"info",
							"discovery_backoff_waiting",
							"Skipping automatic discovery because exponential backoff is still active",
								{
									source,
									consecutiveLoops: consecutiveDiscoveryLoops,
									retryInMs: nextAutomaticDiscoveryAt - now,
									nextAutomaticDiscoveryAt,
								},
						);
						return;
					}

					const nextLoop = consecutiveDiscoveryLoops + 1;
					if (nextLoop > MAX_CONSECUTIVE_DISCOVERY_LOOPS) {
						recordReaderDiagnostic(
							"warn",
							"discovery_loop_limit_reached",
							"Skipping automatic discovery because the consecutive loop limit was reached",
								{
									source,
									consecutiveLoops: consecutiveDiscoveryLoops,
									maxConsecutiveLoops: MAX_CONSECUTIVE_DISCOVERY_LOOPS,
								},
						);
						return;
					}

					const nextRetryDelayMs =
						nextLoop < MAX_CONSECUTIVE_DISCOVERY_LOOPS
							? getAutomaticDiscoveryBackoffMs(nextLoop + 1)
							: null;
					const nextRetryAt =
						nextRetryDelayMs == null ? null : now + nextRetryDelayMs;

					set({
						consecutiveDiscoveryLoops: nextLoop,
						nextAutomaticDiscoveryAt: nextRetryAt,
					});
					recordReaderDiagnostic(
						"info",
						"discovery_loop_counted",
						"Counted an automatic discovery cycle",
						{
							source,
							consecutiveLoops: nextLoop,
							maxConsecutiveLoops: MAX_CONSECUTIVE_DISCOVERY_LOOPS,
							nextRetryDelayMs,
							nextRetryAt,
						},
					);
				}

				LogStore.getState().info("[Stripe] Discovering readers");
				set({ lastEvent: "discoverReaders" });
				clearScheduledReaderRecovery();
				recordReaderDiagnostic(
					"info",
					"discovery_started",
					"Starting reader discovery cycle",
					{
						source,
						initiatedByUser,
						consecutiveLoops: get().consecutiveDiscoveryLoops,
						lastConnectedReaderSerial: get().lastConnectedReaderSerial,
						simulated: get().simulated,
					},
				);

				set({ state: "discovering" });
				emitReaderSignal("reader_discover_started", {
					details: {
						lastConnectedReaderSerial:
							get().lastConnectedReaderSerial ?? "none",
					},
				});

				// cancel any in-progress discovery to prevent duplicates
				try {
					await terminal.cancelDiscovering();
				} catch {
					if (get().logLevel <= 1) {
						console.log("[StripeStore] No concurrent discovery in progress. Proceeding with discovery.");
					}
				}

				set({ readers: [], readerDiscoveryMethods: {} });

				// usb discovery
				if (Platform.OS === "android" && !get().simulated) {
					if (get().logLevel <= 1) {
						console.log("[StripeStore] Starting USB discovery...");
					}

					set({ activeDiscoveryMethod: "usb" });

					const usbCancellationTimer = setTimeout(async () => {
						await get().cancelDiscovering(terminal);
					}, USB_DISCOVERY_TIMEOUT_MS);

					try {
						const { error } = await terminal.discoverReaders({
							discoveryMethod: "usb",
							simulated: false,
						});

							if (error && error.code !== ("USER_ERROR.CANCELED" as any)) {
								recordReaderDiagnostic(
									"warn",
									"usb_discovery_error",
									error.message as string,
									{ code: (error as { code?: string }).code ?? null },
								);
								if (get().logLevel <= 2) {
								console.warn("[StripeStore] USB discovery error:", error.message);
							}
						}
						} catch (error) {
							recordReaderDiagnostic(
								"error",
								"usb_discovery_exception",
								String(error),
							);
							if (get().logLevel <= 2) {
							console.warn("[StripeStore] USB discovery threw:", error);
						}
					} finally {
						clearTimeout(usbCancellationTimer);
					}

						const usbReaders = get().readers;
						recordReaderDiagnostic(
							usbReaders.length > 0 ? "info" : "warn",
							"usb_discovery_finished",
							usbReaders.length > 0
								? "USB discovery found candidate readers"
								: "USB discovery found no readers",
							{ discoveredReaders: usbReaders.length },
						);
						emitReaderSignal("reader_discover_usb_result", {
						resultOverride: usbReaders.length > 0 ? "success" : "failure",
						details: { discoveredReaders: usbReaders.length },
					});

					if (usbReaders.length > 0) {
						const lastSerial = get().lastConnectedReaderSerial;
						let target = usbReaders.find(
							(r) => lastSerial && r.serialNumber === lastSerial,
						);

						if (!target && usbReaders.length === 1) {
							target = usbReaders[0];
						}

						if (get().logLevel <= 1) {
							console.log(
								`[StripeStore] Found ${usbReaders.length} USB reader(s), skipping Bluetooth. ` +
								`lastSerial=${lastSerial} targetSerial=${target?.serialNumber}`,
							);
						}

						if (target) {
							await get().connectToReader(target, terminal);
						} else {
							set({ state: "mustSelectReader" });
						}
						return;
					}

					if (get().logLevel <= 1) {
						console.log("[StripeStore] No USB readers found, falling back to Bluetooth.");
					}
				}

				// bluetooth discovery
				set({ readers: [], activeDiscoveryMethod: "bluetoothScan" });

				const hasPermissions = await checkBluetoothPermissions();
				if (!hasPermissions) {
					recordReaderDiagnostic(
						"error",
						"bluetooth_permissions_missing",
						"Bluetooth permissions are missing or Android refused the permission request",
					);
					emitReaderSignal("reader_discover_bt_result", {
						resultOverride: "failure",
						failureReason: "Bluetooth permissions are required to discover card readers",
					});
					get().setError("Bluetooth permissions are required to discover card readers");
					set({ state: "mustSelectReader" });
					return;
				}

				const locationServicesOk =
					await ensureAndroidLocationServicesEnabled();
				if (!locationServicesOk) {
					recordReaderDiagnostic(
						"error",
						"location_services_disabled",
						"Android location services are off or no active provider is enabled",
					);
					emitReaderSignal("reader_discover_bt_result", {
						resultOverride: "failure",
						failureReason: "Location services disabled",
					});
					get().setError(
						"Turn on Location in device settings (main switch) to use Bluetooth readers.",
					);
					set({ state: "mustSelectReader" });
					return;
				}

			// 12-second window: BLE readers need up to ~10s after USB detach
			// before they start advertising over Bluetooth.
				const cancellationTimer = setTimeout(async () => {
					await get().cancelDiscovering(terminal);

					const readers = get().readers;
					recordReaderDiagnostic(
						readers.length > 0 ? "info" : "warn",
						"bluetooth_discovery_finished",
						readers.length > 0
							? "Bluetooth discovery found candidate readers"
							: "Bluetooth discovery found no readers",
						{
							discoveredReaders: readers.length,
							lastConnectedReaderSerial: get().lastConnectedReaderSerial,
						},
					);
					emitReaderSignal("reader_discover_bt_result", {
					resultOverride: readers.length > 0 ? "success" : "failure",
					details: { discoveredReaders: readers.length },
				});
				const lastSerial = get().lastConnectedReaderSerial;
				let target = readers.find(
					(r) => lastSerial && r.serialNumber === lastSerial,
				);

				if (!target && readers.length === 1) {
					target = readers[0];
				}

				if (get().logLevel <= 1) {
					console.log(
						`[StripeStore] Bluetooth discovery complete. readers=${readers.length} ` +
						`lastSerial=${lastSerial} targetSerial=${target?.serialNumber}`,
					);
				}

				if (target) {
					await get().connectToReader(target, terminal);
				} else if (readers.length > 0) {
					set({ state: "mustSelectReader" });
				} else {
					emitReaderSignal("reader_discover_cycle_failed", {
						failureReason: "No USB or Bluetooth readers discovered",
					});
					scheduleReaderRecovery(terminal, "discovery-cycle-failed");
				}
				// If readers.length === 0 here, the periodic interval in
				// stripeContext will kick off another discoverReaders cycle.
			}, BLUETOOTH_DISCOVERY_TIMEOUT_MS);

				try {
					if (get().logLevel <= 1) {
						console.log(`[StripeStore] Starting Bluetooth discovery, simulated=${get().simulated}`);
					}

					const { error } = await terminal.discoverReaders({
						discoveryMethod: "bluetoothScan",
						simulated: get().simulated,
					});

					if (error && error.code !== ("USER_ERROR.CANCELED" as any)) {
						const errorCode = (error as { code?: string }).code;
						if (
							errorCode ===
							"USER_ERROR.LOCATION_SERVICES_DISABLED"
						) {
							showAndroidLocationSettingsGuidanceForTerminal();
						}
						recordReaderDiagnostic(
							"error",
							"bluetooth_discovery_error",
							error.message as string,
							{ code: errorCode ?? null },
						);
						emitReaderSignal("reader_discover_bt_result", {
							resultOverride: "failure",
							failureReason: error.message as string,
						});
						emitReaderSignal("reader_discover_cycle_failed", {
							failureReason: error.message as string,
						});
						if (
							errorCode !== "USER_ERROR.LOCATION_SERVICES_DISABLED" &&
							errorCode !== "USER_ERROR.BLUETOOTH_PERMISSION_DENIED"
						) {
							scheduleReaderRecovery(terminal, "bluetooth-discovery-error");
						}
						get().setError(error.message as string);
						return;
					}
				} catch (error) {
					recordReaderDiagnostic(
						"error",
						"bluetooth_discovery_exception",
						String(error),
					);
					emitReaderSignal("reader_discover_bt_result", {
						resultOverride: "failure",
						failureReason: String(error),
					});
					emitReaderSignal("reader_discover_cycle_failed", {
						failureReason: String(error),
					});
					scheduleReaderRecovery(terminal, "bluetooth-discovery-exception");
					get().setError(error as string);
				} finally {
					clearTimeout(cancellationTimer);
					set({ activeDiscoveryMethod: null });
					// Avoid clobbering "healthy" / in-flight connect: the timer may still be
					// calling connectToReader when discoverReaders' promise settles.
					const { connectedReader, isConnecting, state: st } = get();
					if (!connectedReader && !isConnecting && st === "discovering") {
						set({ state: "mustSelectReader" });
					}
				}
			},

			cancelDiscovering: async (terminal: TerminalInstance) => {
				activeTerminal = terminal;
				set({ lastEvent: "cancelDiscovering" });

				try {
					await terminal.cancelDiscovering();
				} catch (error) {
					get().setError(error as string);
				}
			},

			disconnectReader: async (terminal: TerminalInstance) => {
				activeTerminal = terminal;
				set({ lastEvent: "disconnectReader" });
				clearScheduledReaderRecovery();
				try {
					await terminal.disconnectReader();
					set({ connectedReader: null });
					set({ state: "mustSelectReader" });
				} catch (error) {
					get().setError(error as string);
				}
			},

			rebootReader: async (terminal: TerminalInstance) => {
				activeTerminal = terminal;
				set({ lastEvent: "rebootReader" });
				try {
					const oldState = get().state;
					set({ state: "rebooting" });
					await terminal.rebootReader();
					set({ state: oldState });
				} catch (error) {
					get().setError(error as string);
				}
			},

			connectToReader: async (
				reader: Reader.Type,

				terminal: TerminalInstance,
			) => {
				activeTerminal = terminal;
				if (get().logLevel <= 1) {
					console.log("connectToReader", reader.serialNumber);
				}

				set({ lastEvent: "connectToReader", isConnecting: true });
				clearScheduledReaderRecovery();
				recordReaderDiagnostic(
					"info",
					"connect_started",
					"Starting reader connection attempt",
					{
						serialNumber: reader.serialNumber,
						deviceType: reader.deviceType ?? null,
					},
				);

				const selectedLocation = LocationStore.getState().selectedLocation;

				const stripeLocationId =
					LocationStore.getState().selectedLocation?.stripe_location_id;

					if (!selectedLocation) {
						recordReaderDiagnostic(
							"error",
							"connect_blocked_no_location",
							"Cannot connect to a reader because no POS location is selected",
						);
						get().setError(
						"Please select a location before connecting to a reader",
					);
					set({ isConnecting: false });
					return;
				}

					if (!stripeLocationId) {
						recordReaderDiagnostic(
							"error",
							"connect_blocked_no_stripe_location",
							"Selected location is missing stripe_location_id",
							{
								locationId: selectedLocation.location_id,
							},
						);
						get().setError(
						"Cannot connect to reader. Your selected location does not have a stripe location id set.",
					);
					set({ isConnecting: false });
					return;
				}

				try {
						if (!terminal.getIsInitialized()) {
							recordReaderDiagnostic(
								"warn",
								"connect_terminal_not_initialized",
								"Terminal was not initialized when connect started; initializing now",
							);
						if (get().logLevel <= 1) {
							console.log("Terminal not initialized, initializing now...");
						}

						await terminal.initialize();

						if (get().logLevel <= 1) {
							console.log("Initialization complete");
						}
					}

					// connecting during discovery breaks state
					try {
						await terminal.cancelDiscovering();
					} catch {
					}

					if (get().logLevel <= 1) {
						console.log("connectedReader", get().connectedReader?.serialNumber);

						console.log("reader", reader.serialNumber);
					}

					if (
						get().connectedReader &&
						get().connectedReader?.serialNumber == reader.serialNumber &&
						get().connectionStatus === "connected"
					) {
						if (get().logLevel <= 1) {
							console.log("Reader already connected");
						}

						set({ state: "healthy", isConnecting: false });

						return;
					}

					// disconnect from current reader if you're trying to connect to a different one
					else if (
						get().connectedReader &&
						get().connectedReader?.serialNumber !== reader.serialNumber
					) {
						try {
							await get().disconnectReader(terminal);
						} catch (error) {
							set({ connectedReader: await terminal.getConnectedReader() });
						}
					}

						const discoveryMethod =
							get().readerDiscoveryMethods[reader.serialNumber] ?? "bluetoothScan";
						recordReaderDiagnostic(
							"info",
							"connect_method_resolved",
							"Resolved connection method for reader",
							{
								serialNumber: reader.serialNumber,
								discoveryMethod,
								effectiveLocationId: reader.locationId || stripeLocationId,
							},
						);

					// Check permissions before connecting for Bluetooth-based methods only
					if (discoveryMethod === "bluetoothScan") {
						const hasPermissions = await checkBluetoothPermissions();

						if (!hasPermissions) {
							get().setError(
								"Bluetooth permissions required to connect to reader",
							);
							emitReaderSignal("reader_connect_failed", {
								failureReason: "Bluetooth permissions required to connect to reader",
								details: { serialNumber: reader.serialNumber },
							});
							set({ connectedReader: null, isConnecting: false });
							return;
						}
					}

					// todo: ensure user location and reader location are in sync
					const effectiveLocationId = reader.locationId || stripeLocationId;

					if (get().logLevel <= 1) {
						console.log(`[StripeStore] Connecting via discoveryMethod="${discoveryMethod}"`);
					}

					console.log("locationId", effectiveLocationId);

					const { reader: connectedReader, error } = await terminal.connectReader(
						{
							reader,
							autoReconnectOnUnexpectedDisconnect: true,
							locationId: effectiveLocationId,
						},
						discoveryMethod as Reader.DiscoveryMethod
					);

					// Check SDK error response

						if (error) {
							recordReaderDiagnostic(
								"error",
								"connect_error",
								error.message as string,
								{
									code: (error as { code?: string }).code ?? null,
									serialNumber: reader.serialNumber,
									discoveryMethod,
								},
							);
							get().setError(error.message as string);
						emitReaderSignal("reader_connect_failed", {
							failureReason: error.message as string,
							details: {
								serialNumber: reader.serialNumber,
								discoveryMethod,
							},
						});
						scheduleReaderRecovery(terminal, "connect-error");

						if (get().logLevel <= 1) {
							console.log("error", error);
						}

						set({ connectedReader: null, isConnecting: false });

						return;
					}

						if (!connectedReader) {
							recordReaderDiagnostic(
								"error",
								"connect_empty_result",
								"connectReader returned without an error and without a connected reader",
								{
									serialNumber: reader.serialNumber,
									discoveryMethod,
								},
							);
							get().setError("Failed to connect to reader. Please try again.");
						emitReaderSignal("reader_connect_failed", {
							failureReason: "connectReader returned no reader",
							details: {
								serialNumber: reader.serialNumber,
								discoveryMethod,
							},
						});
						scheduleReaderRecovery(terminal, "connect-empty");

						set({ connectedReader: null, isConnecting: false });

						return;
					}


					if (get().logLevel <= 1) {
						console.log("connected reader", connectedReader);
					}

					// check for updates

					if (
						reader.availableUpdate &&
						reader.availableUpdate.requiredAt! < new Date().toISOString()
					) {
						set({ updateRequired: true }); // updates in this slot are MANDATORY and the user will be prompted to update

						get().updateReader(terminal);
					} else if (reader.availableUpdate) {
						set({ updateRequired: false }); // do nothing if its optional. the user will be able to continue
					}

						LogStore.getState().info("[Stripe] Reader connected: " + reader.serialNumber);
						trackPosTelemetry("peripheral", "stripe_reader_connected", reader.serialNumber ?? undefined);
						resetDiscoveryLoopCounter("connect_succeeded");
						recordReaderDiagnostic(
							"info",
							"connect_succeeded",
							"Reader connected successfully",
							{
								serialNumber: connectedReader.serialNumber,
								discoveryMethod,
								deviceType: connectedReader.deviceType ?? null,
							},
						);
					emitReaderSignal("reader_connect_succeeded", {
						details: {
							serialNumber: connectedReader.serialNumber,
							discoveryMethod,
						},
					});
					set({
						connectedReader,
						state: "healthy",
						isConnecting: false,
						error: null,
					});
					get().setLastConnectedReader(
						connectedReader.serialNumber ?? null,
						discoveryMethod,
					);
					get().fixStaleConnections(terminal);
					} catch (error) {
						recordReaderDiagnostic(
							"error",
							"connect_exception",
							String(error),
							{ serialNumber: reader.serialNumber },
						);
						get().setError(error as string);
					emitReaderSignal("reader_connect_failed", {
						failureReason: String(error),
						details: { serialNumber: reader.serialNumber },
					});
					scheduleReaderRecovery(terminal, "connect-exception");
					set({ isConnecting: false });
				}
			},

			updateReader: async (terminal: TerminalInstance) => {
				set({ lastEvent: "updateReader" });

				if (!get().connectedReader) {
					get().setError("No reader connected");

					return;
				}

				try {
					set({ state: "updating" });

					await terminal.installAvailableUpdate();

					set({ state: "healthy" });
				} catch (error) {
					get().setError(error as string);
				}
			},

			createOrder: async (order: Order) => {
				set({ lastEvent: "createOrder" });

				try {
					if (get().logLevel <= 1) {
						console.log("Creating order");
						console.log(`${API_BASE_URL}/create-order`);
					}

					const headers = await getAuthHeaders();
					const response = await fetch(`${API_BASE_URL}/create-order`, {
						method: "POST",
						headers,
						body: JSON.stringify({ order }),
					});

					if (!response.ok) {
						const err = await response.json();
						throw new Error(err.error || `Server error: ${response.status}`);
					}

					const data = await response.json();

					if (get().logLevel <= 1) {
						console.log("Order created with ID:", data.orderId);
					}

					return data.orderId;
				} catch (error) {
					if (get().logLevel <= 3) {
						console.error("Error creating order:", error);
					}
					get().setError(("Error creating order: " + error) as string);
					throw error;
				}
			},

			getOrderPaymentIntent: async (
				orderId: number,
				tipAmount?: number,
				paymentAmountCents?: number,
			) => {
				set({ lastEvent: "getOrderPaymentIntent" });

				try {
					if (get().logLevel <= 1) {
						console.log("Getting payment intent for order:", orderId);
						console.log(`${API_BASE_URL}/create-payment-intent`);
					}

					const headers = await getAuthHeaders();
					const body: Record<string, unknown> = {
						orderId,
						tipAmount: tipAmount || 0,
					};
					if (paymentAmountCents != null) {
						body.amount = paymentAmountCents;
					}
					const response = await fetch(
						`${API_BASE_URL}/create-payment-intent`,
						{
							method: "POST",
							headers,
							body: JSON.stringify(body),
						},
					);

					if (!response.ok) {
						const err = await response.json();
						throw new Error(err.error || `Server error: ${response.status}`);
					}

					const data = await response.json();

					if (get().logLevel <= 1) {
						console.log("Payment intent data:", data);
					}

					return {
						clientSecret: data.clientSecret,
						remainingBalance:
							typeof data.remainingBalance === "number"
								? data.remainingBalance
								: undefined,
						chargeTotal:
							typeof data.charges?.total === "number"
								? data.charges.total
								: undefined,
					};
				} catch (error) {
					if (get().logLevel <= 3) {
						console.error("Error getting order payment intent:", error);
					}
					get().setError(
						("Error getting order payment intent: " + error) as string,
					);

					throw error;
				}
			},

			legacyCollectPayment: async (terminal: TerminalInstance) => {
				LogStore.getState().info("[Stripe] legacyCollectPayment started");
				set({ lastEvent: "collectPayment" });

				// Guard against duplicate calls
				if (get().paymentStatus === "processing") {
					if (get().logLevel <= 1) {
						console.log("Payment already in progress, skipping duplicate call");
					}
					return;
				}

				if (!get().connectedReader) {
					if (get().logLevel <= 3) {
						console.error("Cannot collect payment: No reader connected.");
					}

					get().setError(
						"No reader connected. Please connect to a reader in settings.",
					);

					return;
				}

				// Set processing status immediately to prevent duplicate calls
				set({ paymentStatus: "processing" });

				try {
					// Step 1: Get payment intent for the working order from backend

					const currentOrder = useCartStore.getState().workingOrder;

					// Check for location mismatch

					const connectionLocationId =
						LocationStore.getState().selectedLocation?.location_id;

					if (
						connectionLocationId &&
						currentOrder.location_id != connectionLocationId
					) {
						if (get().logLevel <= 3) {
							console.error(
								`[CRITICAL] LOCATION MISMATCH: Terminal connected via Location ${connectionLocationId}, but Order is for Location ${currentOrder.location_id}. This WILL cause "No such payment_intent" error.`,
							);
						}
					}

					const backendPaymentIntent =
						await get().legacyGetOrderPaymentIntent(currentOrder);

					if (get().logLevel <= 1) {
						console.log("backendPaymentIntent", backendPaymentIntent);
					}

					if (!backendPaymentIntent) {
						if (get().logLevel <= 3) {
							console.error(
								"Payment intent not received from backend for order:",
								currentOrder.order_id,
							);
						}

						return;
					}

					// Retrieve the PaymentIntent through the Terminal SDK
					if (get().logLevel <= 1) {
						console.log("Retrieving payment intent from Stripe SDK...");
					}

					const { paymentIntent, error: retrieveError } =
						await terminal.retrievePaymentIntent(backendPaymentIntent);

					if (get().logLevel <= 1) {
						console.log(
							"Retrieved payment intent:",
							paymentIntent ? paymentIntent.id : "failed",
						);
					}

					if (retrieveError || !paymentIntent) {
						if (get().logLevel <= 3) {
							console.error("Error retrieving payment intent:", retrieveError);
						}
						await get().recordPaymentFailure(
							buildPaymentFailureDetails(
								retrieveError ?? new Error("Failed to retrieve payment intent"),
								"retrieve_payment_intent",
								{
									orderId: currentOrder.order_id,
									readerSerialNumber: get().connectedReader?.serialNumber ?? null,
								},
							),
						);

						return;
					}

					// Collect payment method on the connected reader
					const timeout = setTimeout(() => {
						terminal.cancelCollectPaymentMethod();
						router.push("/"); // redirect to home screen for POS
					}, 30000);

					const collectResult = await terminal.collectPaymentMethod({
						paymentIntent: paymentIntent, // Now using Terminal SDK PaymentIntent with sdkUuid
					});

					clearTimeout(timeout);

					if (collectResult.error) {
						if (collectResult.error.code === CommonError.Canceled) {
							if (get().logLevel <= 1) {
								console.log("Payment collection cancelled.");
							}

							return;
						}

						if (get().logLevel <= 3) {
							console.error(
								"Error collecting payment method:",

								collectResult.error,
							);
						}

						set({ paymentStatus: "failed" });

						return;
					}

					// Step 4: Confirm the payment

					const confirmResult = await terminal.confirmPaymentIntent({
						paymentIntent: collectResult.paymentIntent, // Use the PaymentIntent from collectResult
					});

					if (confirmResult.error) {
						if (get().logLevel <= 1) {
							console.log(
								"Error confirming payment intent:",

								confirmResult.error,
							);
						}

						set({ paymentStatus: "failed" });

						return;
					}

					LogStore.getState().info("[Stripe] legacyPayment confirmed: " + confirmResult.paymentIntent?.status);
					set({ paymentStatus: confirmResult.paymentIntent?.status });
				} catch (error) {
					if (get().logLevel <= 3) {
						console.error("Payment processing error:", error);
					}
					if (error instanceof Error) LogStore.getState().reportError(error);
				}
			},

			legacyGetOrderPaymentIntent: async (order: Order) => {
				set({ lastEvent: "getOrderPaymentIntent" });

				try {
					if (get().logLevel <= 1) {
						console.log("Getting order payment intent");

						console.log(`${API_BASE_URL}/create-payment-intent`);
					}

					const response = await fetch(
						`${API_BASE_URL}/create-payment-intent`,

						{
							method: "POST",
							headers: { "Content-Type": "application/json" },
							body: JSON.stringify({ order }),
						},
					);

					const data = await response.json();

					if (get().logLevel <= 1) {
						console.log("data", data);
						console.log("order", order);
					}

					return data.clientSecret;
				} catch (error) {
					if (get().logLevel <= 3) {
						console.error("Error getting order payment intent:", error);
					}
					get().setError(
						("Error getting order payment intent: " + error) as string,
					);

					throw error;
				}
			},

			collectPayment: async (terminal: TerminalInstance) => {
				LogStore.getState().info("[Stripe] collectPayment started");
				set({ lastEvent: "collectPayment" });

				// Guard against duplicate calls
				if (get().paymentStatus === "processing") {
					if (get().logLevel <= 1) {
						console.log("Payment already in progress, skipping duplicate call");
					}
					return;
				}

				if (!get().connectedReader) {
					if (get().logLevel <= 3) {
						console.error("Cannot collect payment: No reader connected.");
					}

					get().setError(
						"No reader connected. Please connect to a reader in settings.",
					);

					return;
				}

				// Step 1: Get payment intent for the working order from backend

				// Set processing status immediately to prevent duplicate calls
				set({ paymentStatus: "processing" });

				try {
					// Step 1: Create order in database first
					const currentOrder = useCartStore.getState().workingOrder;
					const tipAmount = useCartStore.getState().selectedTip || 0;

					// Check for location mismatch
					const connectionLocationId =
						LocationStore.getState().selectedLocation?.location_id;

					if (
						connectionLocationId &&
						currentOrder.location_id != connectionLocationId
					) {
						if (get().logLevel <= 3) {
							console.error(
								`[CRITICAL] LOCATION MISMATCH: Terminal connected via Location ${connectionLocationId}, but Order is for Location ${currentOrder.location_id}. This WILL cause "No such payment_intent" error.`,
							);
						}
					}

					// Create order first to get orderId
					const orderId = await get().createOrder(currentOrder);

					if (!orderId) {
						if (get().logLevel <= 3) {
							console.error("Failed to create order in database.");
						}
						return;
					}

					if (get().logLevel <= 1) {
						console.log("Order created with ID:", orderId);
					}

					// Step 2: Get payment intent using orderId
					const { clientSecret: orderPiClientSecret } =
						await get().getOrderPaymentIntent(orderId, tipAmount);

					if (get().logLevel <= 1) {
						console.log("orderPiClientSecret", orderPiClientSecret);
					}

					if (!orderPiClientSecret) {
						if (get().logLevel <= 3) {
							console.error(
								"Payment intent not received from backend.",
								currentOrder,
							);
						}

						return;
					}

					// Step 2: Retrieve the PaymentIntent through the Terminal SDK

					// This adds the sdkUuid field that Stripe Terminal requires

					if (get().logLevel <= 1) {
						console.log("Retrieving payment intent from Stripe SDK...");
					}

					const { paymentIntent, error: retrieveError } =
						await terminal.retrievePaymentIntent(orderPiClientSecret);

					if (get().logLevel <= 1) {
						console.log(
							"Retrieved payment intent:",

							paymentIntent ? paymentIntent.id : "failed",
						);
					}

					if (retrieveError || !paymentIntent) {
						if (get().logLevel <= 3) {
							console.error("Error retrieving payment intent:", retrieveError);
						}

						return;
					}

					// Step 3: Collect payment method on the connected reader. Stays here until user pays or for 30 seconds, wherein itll reset the payment.

					const timeout = setTimeout(() => {
						terminal.cancelCollectPaymentMethod();

						router.push("/cart"); // redirect to cart screen
					}, 30000);

					const collectResult = await terminal.collectPaymentMethod({
						paymentIntent: paymentIntent,
					});

					clearTimeout(timeout);

					if (collectResult.error) {
						if (collectResult.error.code === CommonError.Canceled) {
							if (get().logLevel <= 1) {
								console.log("Payment collection cancelled.");
							}

							return;
						}

						if (get().logLevel <= 3) {
							console.error(
								"Error collecting payment method:",
								collectResult.error,
							);
						}
						await get().recordPaymentFailure(
							buildPaymentFailureDetails(
								collectResult.error,
								"collect_payment_method",
								{
									orderId,
									paymentIntentId: paymentIntent.id,
									readerSerialNumber: get().connectedReader?.serialNumber ?? null,
									amountCents: paymentIntent.amount ?? null,
								},
							),
						);

						return;
					}

					// Confirm the payment
					const confirmResult = await terminal.confirmPaymentIntent({
						paymentIntent: collectResult.paymentIntent,
					});

					if (confirmResult.error) {
						if (get().logLevel <= 1) {
							console.log(
								"Error confirming payment intent:",
								confirmResult.error,
							);
						}
						await get().recordPaymentFailure(
							buildPaymentFailureDetails(
								confirmResult.error,
								"confirm_payment_intent",
								{
									orderId,
									paymentIntentId:
										collectResult.paymentIntent?.id ?? paymentIntent.id ?? null,
									readerSerialNumber: get().connectedReader?.serialNumber ?? null,
									amountCents:
										collectResult.paymentIntent?.amount ??
										paymentIntent.amount ??
										null,
								},
							),
						);

						return;
					}

					LogStore.getState().info("[Stripe] Payment confirmed: " + confirmResult.paymentIntent?.status);
					set({ paymentStatus: confirmResult.paymentIntent?.status });
				} catch (error) {
					if (get().logLevel <= 3) {
						console.error("Payment processing error:", error);
					}
					if (error instanceof Error) LogStore.getState().reportError(error);
					set({ paymentStatus: "failed" });
				}
			},

			setIsCollecting: (val: boolean) => set({ isCollecting: val }),

			collectPaymentForOrder: async (
				terminal: TerminalInstance,
				orderId: number,
				tipAmount?: number,
				preCreatedClientSecret?: string,
			) => {
				if (get().isCollecting) return;
				set({
					isCollecting: true,
					lastEvent: "collectPaymentForOrder",
					lastPaymentFailure: null,
				});

				try {
					if (!get().connectedReader) {
						if (get().logLevel <= 3) {
							console.error("Cannot collect payment: No reader connected.");
						}

						get().setError(
							"No reader connected. Please connect to a reader in settings.",
						);

						return;
					}

					if (get().logLevel <= 1) {
						console.log("Collecting payment for existing order:", orderId);
					}

					const clientSecretForRetrieve = preCreatedClientSecret
						? preCreatedClientSecret
						: (await get().getOrderPaymentIntent(
							orderId,
							tipAmount || 0,
						)).clientSecret;

					if (get().logLevel <= 1) {
						console.log("clientSecretForRetrieve", clientSecretForRetrieve);
					}

					if (!clientSecretForRetrieve) {
						if (get().logLevel <= 3) {
							console.error(
								"Payment intent not received from backend for order:",
								orderId,
							);
						}

						return;
					}

					// Retrieve the PaymentIntent through the Terminal SDK
					if (get().logLevel <= 1) {
						console.log("Retrieving payment intent from Stripe SDK...");
					}

					const { paymentIntent, error: retrieveError } =
						await terminal.retrievePaymentIntent(clientSecretForRetrieve);

					if (get().logLevel <= 1) {
						console.log(
							"Retrieved payment intent:",
							paymentIntent ? paymentIntent.id : "failed",
						);
					}

					if (retrieveError || !paymentIntent) {
						if (get().logLevel <= 3) {
							console.error("Error retrieving payment intent:", retrieveError);
						}

						return;
					}

					// Collect payment method on the connected reader
					const timeout = setTimeout(() => {
						terminal.cancelCollectPaymentMethod();
						router.push("/"); // redirect to home screen for POS
					}, 30000);

					set({ paymentStatus: "processing" });

					const collectResult = await terminal.collectPaymentMethod({
						paymentIntent: paymentIntent,
					});

					clearTimeout(timeout);

					if (collectResult.error) {
						if (collectResult.error.code === CommonError.Canceled) {
							if (get().logLevel <= 1) {
								console.log("Payment collection cancelled.");
							}

							return;
						}

						if (get().logLevel <= 3) {
							console.error(
								"Error collecting payment method:",
								collectResult.error,
							);
						}

						set({ paymentStatus: "failed" });

						return;
					}

					// Confirm the payment
					const confirmResult = await terminal.confirmPaymentIntent({
						paymentIntent: collectResult.paymentIntent,
					});

					if (confirmResult.error) {
						if (get().logLevel <= 1) {
							console.log(
								"Error confirming payment intent:",
								confirmResult.error,
							);
						}

						set({ paymentStatus: "failed" });

						return;
					}
					LogStore.getState().info("[Stripe] OrderPayment confirmed: " + confirmResult.paymentIntent?.status);
					set({ paymentStatus: confirmResult.paymentIntent?.status });
				} catch (error) {
					if (get().logLevel <= 3) {
						console.error("Payment processing error:", error);
					}
					if (error instanceof Error) LogStore.getState().reportError(error);
					await get().recordPaymentFailure(
						buildPaymentFailureDetails(error, "unexpected", {
							orderId,
							readerSerialNumber: get().connectedReader?.serialNumber ?? null,
						}),
					);
				} finally {
					set({ isCollecting: false });
				}
			},

			setPaymentStatus: (status: PaymentIntent.Status | null) => {
				set({ paymentStatus: status });
			},

			setSimulatedCard: (card?: string) => {
				set({ simulatedCard: card });
			},

			simulatePayment: async (
				result: "fail" | "success",
				terminal: TerminalInstance,
			) => {
				if (get().logLevel <= 1) {
					console.log(`Simulating payment result: ${result}`);
				}
				const card =
					result === "success" ? "4242424242424242" : "4000000000000002";

				set({ simulatedCard: card });

				try {
					// This method exists in the SDK and triggers the read on simulated readers
					// checking if function exists first to be safe, though types say it should
					if (!terminal.setSimulatedCard) {
						return;
					}

					const response = await terminal.setSimulatedCard(card);

					if (response && response.error) {
						if (get().logLevel <= 3) {
							console.error("Error setting simulated card:", response.error);
						}
						get().setError(
							"Failed to simulate card: " + response.error.message,
						);
					} else {
						if (get().logLevel <= 1) {
							console.log("Successfully set simulated card on terminal");
						}
					}
				} catch (error) {
					if (get().logLevel <= 3) {
						console.error("Exception in simulatePayment:", error);
					}
				}
			},

			getConnectionToken: async () => {
				const selectedLocation = LocationStore.getState().selectedLocation;
				const locationId = selectedLocation?.location_id;
				const stripeLocationId = selectedLocation?.stripe_location_id;


				if (get().logLevel <= 1) {
					console.log(
						"[StripeStore] Getting connection token. LocationID:",
						locationId,
						"StripeLocationID:",
						stripeLocationId,
					);
				}

				set({ lastEvent: "getConnectionToken" });

				if (!locationId) {
					get().setError("Cannot get connection token: No location selected.");
					return;
				}

				const { data } = await supabase.auth.getSession();
				if (!data.session) {
					get().logLevel <= 2 &&
						console.warn("[StripeStore] Cannot connect to stripe unless user is signed in..");
					return;
				}

				if (get().logLevel <= 1) {
					console.log(
						"[StripeStore] Session present, fetching connection token",
					);
				}

				try {
					if (get().logLevel <= 1) {
						console.log(
							`[StripeStore] Fetching from ${API_BASE_URL}/connection-token with locationId: ${locationId}`,
						);
					}

					const headers = await getAuthHeaders();
					const response = await fetch(`${API_BASE_URL}/connection-token`, {
						method: "POST",
						headers,
						body: JSON.stringify({
							locationId: locationId,
						}),
					});

					if (!response.ok) {
						const text = await response.text();

						if (get().logLevel <= 3) {
							console.error(
								`[StripeStore] Connection token fetch failed. Status: ${response.status}. Body: ${text}`,
							);
						}

						throw new Error(`Server returned ${response.status}: ${text}`);
					}

					const data = await response.json();
					const secret = data.secret;

					if (!secret) {
						if (get().logLevel <= 3) {
							console.error(
								"[StripeStore] No secret received in response:",
								data,
							);
						}
						throw new Error("No secret received in response");
					}

					if (get().logLevel <= 1) {
						console.log("[StripeStore] [SUCCESS] Connection token received");
					}

					return secret;
				} catch (error) {
					if (get().logLevel <= 3) {
						console.error(
							"[StripeStore] Exception in getConnectionToken:",
							error,
						);
					}
					get().setError(`Failed to connect to Stripe: ${error as string}`, undefined, undefined, {
						suppressConsole: true,
					});
					throw error;
				}
			},

			getStripeConnectedReader: async (terminal: TerminalInstance) => {
				try {
					const connectedReader = await terminal.getConnectedReader();
					return JSON.stringify(connectedReader);
				} catch (error) {
					return error as string;
				}
			},

			/**
			 * This function will update the readers array in the store every time the readers array is updated.
			 * Also tags each reader with the discovery method that found it so connectToReader
			 * can use the correct connection mode.
			 */
			onUpdateDiscoveredReaders: (readers: Reader.Type[]) => {
				if (get().logLevel <= 1) {
					console.log("onUpdateDiscoveredReaders", readers.length);
				}
				set({ lastEvent: "onUpdateDiscoveredReaders" });
				recordReaderDiagnostic(
					"info",
					"discovered_readers_updated",
					"Stripe SDK reported an updated discovered reader list",
					{
						readerCount: readers.length,
						serials: readers
							.map((reader) => reader.serialNumber)
							.filter(Boolean)
							.join(", ") || null,
						activeDiscoveryMethod: get().activeDiscoveryMethod,
					},
				);

				const method = get().activeDiscoveryMethod;
				if (method) {
					const methods = { ...get().readerDiscoveryMethods };
					readers.forEach((r) => {
						methods[r.serialNumber] = method;
					});
					set({ readerDiscoveryMethods: methods });
				}

				set({ readers });
			},

			onChangeConnectionStatus: (status: Reader.ConnectionStatus) => {
				set({ lastEvent: "onChangeConnectionStatus" });
				recordReaderDiagnostic(
					status === "notConnected" ? "warn" : "info",
					"connection_status_changed",
					"Stripe SDK connection status changed",
					{ status },
				);
				if (get().logLevel <= 1) {
					console.log("onChangeConnectionStatus", status);
				}
				set({ connectionStatus: status });
				if (status === "notConnected" && get().connectedReader) {
					set({ connectedReader: null });
				}
			},

			onAvailableUpdate: (update: Reader.SoftwareUpdate) => {
				set({ lastEvent: "onAvailableUpdate" });
				const isRequired =
					update.requiredAt != null &&
					update.requiredAt < new Date().toISOString();
				if (!isRequired) return;
				recordReaderDiagnostic(
					"warn",
					"required_update_detected_while_connected",
					"Required update detected on already-connected reader",
					{ requiredAt: update.requiredAt ?? null },
				);
				if (get().isCollecting) {
					// Defer — a payment is in flight. updateRequired flag lets the UI surface this.
					set({ updateRequired: true });
					recordReaderDiagnostic(
						"warn",
						"required_update_deferred",
						"Payment in progress — deferring required reader update",
					);
					return;
				}
				if (!activeTerminal) return;
				void get().updateReader(activeTerminal);
			},

			onUpdateProgress: (progress) => {
				set({ lastEvent: "onUpdateProgress" });
				set({ updateProgress: Number(progress) });
			},

			onDidFinishInstallingUpdate: (error: any) => {
				set({ lastEvent: "onDidFinishInstallingUpdate", updateProgress: null, updateRequired: false });
				if (!error && activeTerminal) {
					scheduleReaderRecovery(activeTerminal, "update-finished", DISCONNECT_RECOVERY_DELAY_MS);
				}
			},

			onDidStartInstallingUpdate: (update: Reader.SoftwareUpdate) => {
				set({ lastEvent: "onDidStartInstallingUpdate" });
				set({ updateProgress: 0 });
			},

			onDidDisconnect: (reason?: Reader.DisconnectReason) => {
				recordReaderDiagnostic(
					"warn",
					"reader_disconnected",
					"Reader disconnected",
					{
						reason: reason ?? "unknown",
						lastConnectedReaderSerial:
							get().lastConnectedReaderSerial ?? null,
					},
				);
				LogStore.getState().warn("[Stripe] Reader disconnected: " + (reason ?? "unknown"));
				trackPosTelemetry(
					"peripheral",
					"stripe_reader_disconnected",
					reason != null ? String(reason) : undefined,
				);
				emitReaderSignal("reader_disconnected", {
					failureReason: reason ? `Reader disconnected: ${reason}` : "Reader disconnected",
					details: {
						reason: reason ?? "unknown",
						lastConnectedReaderSerial:
							get().lastConnectedReaderSerial ?? "none",
					},
				});
				if (get().logLevel <= 1) {
					console.log("onDidDisconnect", reason);
				}
				set((state) => ({
					lastEvent: "onDidDisconnect",
					readers: [],
					connectedReader: null,
					state: "mustSelectReader",
					isConnecting: false,
					reconnectTrigger: state.reconnectTrigger + 1,
				}));
				if (
					reason !== "disconnectRequested" &&
					reason !== "rebootRequested"
				) {
					if (activeTerminal) {
						scheduleReaderRecovery(
							activeTerminal,
							"disconnect",
							DISCONNECT_RECOVERY_DELAY_MS,
						);
					}
				}
			},

			onDidStartReaderReconnect: (
				reader: Reader.Type,
				reason?: Reader.DisconnectReason,
			) => {
				recordReaderDiagnostic(
					"warn",
					"auto_reconnect_started",
					"Stripe SDK started automatic reader reconnect",
					{
						serialNumber: reader.serialNumber,
						reason: reason ?? "unknown",
					},
				);
				if (get().logLevel <= 1) {
					console.log("onDidStartReaderReconnect", reader.serialNumber, reason);
				}
				emitReaderSignal("reader_auto_reconnect_started", {
					details: {
						serialNumber: reader.serialNumber,
						reason: reason ?? "unknown",
					},
				});
				set({
					lastEvent: "onDidStartReaderReconnect",
					state: "discovering",
					isConnecting: true,
				});
			},

			onDidSucceedReaderReconnect: (reader: Reader.Type) => {
				resetDiscoveryLoopCounter("auto_reconnect_succeeded");
				recordReaderDiagnostic(
					"info",
					"auto_reconnect_succeeded",
					"Stripe SDK automatic reader reconnect succeeded",
					{ serialNumber: reader.serialNumber },
				);
				if (get().logLevel <= 1) {
					console.log("onDidSucceedReaderReconnect", reader.serialNumber);
				}
				clearScheduledReaderRecovery();
				emitReaderSignal("reader_auto_reconnect_succeeded", {
					details: { serialNumber: reader.serialNumber },
				});
				set({
					lastEvent: "onDidSucceedReaderReconnect",
					connectedReader: reader,
					state: "healthy",
					error: null,
					isConnecting: false,
				});
				get().setLastConnectedReader(
					reader.serialNumber ?? null,
					get().readerDiscoveryMethods[reader.serialNumber] ??
						get().lastConnectedDiscoveryMethod ??
						null,
				);
			},

			onDidFailReaderReconnect: (reader: Reader.Type) => {
				recordReaderDiagnostic(
					"error",
					"auto_reconnect_failed",
					"Stripe SDK automatic reader reconnect failed",
					{ serialNumber: reader.serialNumber },
				);
				// SDK's BT auto-reconnect gave up — trigger another discovery cycle.
				// reconnectTrigger was already incremented by onDidDisconnect, so we
				// increment again to start a second attempt once the BT settle time
				// has passed.
				LogStore.getState().warn("[Stripe] SDK auto-reconnect failed — triggering fresh discovery");
				trackPosTelemetry("peripheral", "stripe_reader_reconnect_failed");
				emitReaderSignal("reader_reconnect_failed", {
					failureReason: "Stripe SDK auto-reconnect failed",
					details: {
						serialNumber: reader.serialNumber,
						lastConnectedReaderSerial:
							get().lastConnectedReaderSerial ?? "none",
					},
				});
				if (get().logLevel <= 1) {
					console.log("onDidFailReaderReconnect - SDK auto-reconnect failed");
				}
				set((state) => ({
					lastEvent: "onDidFailReaderReconnect",
					isConnecting: false,
					reconnectTrigger: state.reconnectTrigger + 1,
				}));
				if (activeTerminal) {
					scheduleReaderRecovery(activeTerminal, "auto-reconnect-failed");
				}
			},
		})),
		{
			name: "stripe",
			storage: createJSONStorage(() => AsyncStorage),
			partialize: (state) => {
				return {
					lastConnectedReaderSerial: state.lastConnectedReaderSerial,
					lastConnectedDiscoveryMethod: state.lastConnectedDiscoveryMethod,
				};
			},
		},
	),
);

/**
 * Helper function to check and request Bluetooth permissions
 * @returns Promise<boolean> - true if permissions granted, false otherwise
 */
async function checkBluetoothPermissions(): Promise<boolean> {
	if (Platform.OS === "ios") {
		return true;
	}
	if (Platform.OS === "android") {
		return ensureAndroidBlePermissions();
	}
	return true;
}

/**
 * export these functions as hooks
 * so they use the store correctly
 *
 * i had problems doing useStore.getState() etc etc with the printer shit and it didnt update the store live
 */

const useCollectPayments = () => {
	return useStripeStore((state) => state.collectPayment);
};
const useSetPaymentStatus = () => {
	return useStripeStore((state) => state.setPaymentStatus);
};
const useGetPaymentStatus = () => {
	return useStripeStore((state) => state.paymentStatus);
};
const useGetLastPaymentFailure = () => {
	return useStripeStore((state) => state.lastPaymentFailure);
};
async function waitForDiscoveryToSettle(timeoutMs = 20_000): Promise<void> {
	const start = Date.now();
	while (Date.now() - start < timeoutMs) {
		const state = useStripeStore.getState();
		if (!state.activeDiscoveryMethod && state.state !== "discovering") {
			return;
		}
		await new Promise((resolve) => setTimeout(resolve, 250));
	}
	throw new Error("Timed out waiting for Stripe discovery to settle");
}
const runReaderConnectivityDiagnostic = async () => {
	const state = useStripeStore.getState();
	if (state.connectedReader) {
		emitReaderSignal("reader_connect_succeeded", {
			details: {
				serialNumber: state.connectedReader?.serialNumber ?? "unknown",
				source: "diagnostic_existing_connection",
			},
		});
		return true;
	}
	if (state.activeDiscoveryMethod || state.state === "discovering") {
		await waitForDiscoveryToSettle();
		if (useStripeStore.getState().connectedReader) {
			return true;
		}
	}
	if (!activeTerminal) {
		throw new Error("Stripe terminal is not initialized");
	}
	await useStripeStore
		.getState()
		.discoverReaders(activeTerminal, { source: "diagnostic", initiatedByUser: false });
	return Boolean(useStripeStore.getState().connectedReader);
};
export {
	useCollectPayments,
	useSetPaymentStatus,
	useGetPaymentStatus,
	useGetLastPaymentFailure,
	runReaderConnectivityDiagnostic,
};
export default useStripeStore;
