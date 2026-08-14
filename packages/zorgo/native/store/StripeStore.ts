import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
	ErrorCode,
	type Reader,
	type PaymentIntent,
	type PaymentStatus,
	type StripeError,
} from "@stripe/stripe-terminal-react-native";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { TerminalInstance } from "../utils";
import LocationStore from "../../universal/store/LocationStore";
import { apiFetch } from "../../universal/utils/api";
import { supabase } from "../utils/supabase";
import { device, log, payment } from "../../universal/log";

/*
The reader is a Stripe M2 docked over USB on Android. USB is the only discovery method we
use there — a Bluetooth scan against a docked M2 can knock it off its USB connection
, and the BLE path's permission/location prompts are false for
this hardware. iOS has no USB option, so it keeps bluetoothScan.
*/
const DISCOVERY_METHOD: Reader.DiscoveryMethod =
	Platform.OS === "android" ? "usb" : "bluetoothScan";

const DISCOVERY_TIMEOUT_SECONDS = DISCOVERY_METHOD === "usb" ? 4 : 10;
const RECOVERY_BASE_BACKOFF_MS = 5_000;
const RECOVERY_MAX_BACKOFF_MS = 60_000;

let activeTerminal: TerminalInstance | null = null;
let recoveryTimer: ReturnType<typeof setTimeout> | null = null;
let recoveryInFlight = false;
let recoveryBackoffMs = RECOVERY_BASE_BACKOFF_MS;

/** Queue the next pass using the current backoff, then grow it. */
export function scheduleRecovery() {
	if (recoveryTimer !== null || recoveryInFlight) return;
	const delay = recoveryBackoffMs;
	recoveryBackoffMs = Math.min(recoveryBackoffMs * 2, RECOVERY_MAX_BACKOFF_MS);
	recoveryTimer = setTimeout(() => {
		recoveryTimer = null;
		void runRecovery();
	}, delay);
}

/** Reset the backoff and (re)queue at `delayMs`, replacing any pending timer. */
function armRecovery(delayMs: number) {
	recoveryBackoffMs = RECOVERY_BASE_BACKOFF_MS;
	stopRecovery();
	recoveryTimer = setTimeout(() => {
		recoveryTimer = null;
		void runRecovery();
	}, delayMs);
}

export function stopRecovery() {
	if (recoveryTimer) {
		clearTimeout(recoveryTimer);
		recoveryTimer = null;
	}
}

async function runRecovery() {
	const terminal = activeTerminal;
	if (recoveryInFlight) return;
	// No terminal means cleanup() ran — stay stopped. Not-yet-initialized is temporary and
	// must reschedule: returning here on the first pass after initialize() would end the
	// loop for the lifetime of the app.
	if (!terminal) return;
	if (terminal.getIsInitialized() !== true) {
		armRecovery(RECOVERY_BASE_BACKOFF_MS);
		return;
	}
	// Already connected — idle. onDidDisconnect restarts the loop.
	if (useStripeStore.getState().connectedReader) return;

	recoveryInFlight = true;
	try {
		// Never interrupt a payment in flight — the reader is busy and in use by definition.
		if (!useStripeStore.getState().isCollecting) {
			await useStripeStore.getState().discoverReaders(terminal);
		}
	} catch (error) {
		console.warn("[StripeStore] recovery cycle threw", error);
	} finally {
		recoveryInFlight = false;
	}

	// The mirror runs on React's next render, so a connection made just now is not visible
	// here yet. Scheduling anyway is harmless: that pass sees it and idles.
	if (!useStripeStore.getState().connectedReader) scheduleRecovery();
}

export type PaymentFailurePhase =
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

function errorMessage(error: unknown): string {
	if (error instanceof Error && error.message) return error.message;
	if (typeof error === "string") return error;
	if (
		error &&
		typeof error === "object" &&
		typeof (error as { message?: unknown }).message === "string"
	) {
		return (error as { message: string }).message;
	}
	return "Payment failed";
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
	const stripeError = error as Partial<StripeError> | undefined;
	let raw: Record<string, unknown> | null = null;
	try {
		raw = JSON.parse(JSON.stringify(error ?? null));
	} catch {
		raw = null;
	}
	return {
		message: errorMessage(error),
		code: stripeError?.code ?? null,
		declineCode: stripeError?.apiError?.declineCode ?? null,
		type: stripeError?.apiError?.type ?? null,
		phase,
		orderId: context.orderId,
		paymentIntentId: context.paymentIntentId ?? null,
		readerSerialNumber: context.readerSerialNumber ?? null,
		amountCents: context.amountCents ?? null,
		createdAt: new Date().toISOString(),
		raw,
	};
}

// One event, `reason` differentiates — same rule the printer follows for print_failed.
function logConnectFailed(serial: string | null, reason: string, error?: unknown) {
	log.error(
		device.reader_connect_failed,
		{ reader_serial: serial, reason },
		error instanceof Error ? error : undefined,
	);
}

interface StripeStore {
	// --- reader state (mirrored from the SDK by stripeContext; never written here) ---
	connectedReader: Reader.Type | null;
	readers: Reader.Type[];
	/** Raw SDK mirror, for display only — nothing branches on it. */
	connectionStatus: Reader.ConnectionStatus;
	isDiscovering: boolean;
	isConnecting: boolean;
	updateProgress: number | null;
	error: string | null;
	lastConnectedReaderSerial: string | null;

	// --- payment state ---
	paymentStatus: PaymentIntent.Status | "failed" | null;
	/** The reader's own state, not the intent's: "processing" means a card was presented. */
	readerPaymentStatus: PaymentStatus | null;
	isCollecting: boolean;
	lastPaymentFailure: PaymentFailureDetails | null;

	// --- simulation ---
	simulated: boolean;
	simulatedCard: string | null;

	// --- actions ---
	initialize: (terminal: TerminalInstance) => Promise<void>;
	cleanup: () => void;
	discoverReaders: (terminal: TerminalInstance) => Promise<void>;
	autoConnect: (terminal: TerminalInstance | null) => void;
	connectToReader: (reader: Reader.Type, terminal: TerminalInstance) => Promise<void>;
	disconnectReader: (terminal: TerminalInstance) => Promise<void>;
	rebootReader: (terminal: TerminalInstance) => Promise<void>;
	updateReader: (terminal: TerminalInstance) => Promise<void>;
	setError: (message: string | null) => void;
	setIsCollecting: (val: boolean) => void;
	setPaymentStatus: (status: PaymentIntent.Status | "failed" | null) => void;
	clearPaymentFailure: () => void;
	recordPaymentFailure: (details: PaymentFailureDetails) => Promise<void>;
	setSimulatedCard: (card?: string) => void;
	simulatePayment: (result: "fail" | "success", terminal: TerminalInstance) => Promise<void>;

	collectPaymentForOrder: (
		terminal: TerminalInstance,
		orderId: number,
		tipAmount?: number,
		preCreatedClientSecret?: string,
	) => Promise<void>;

	// --- backend ---
	getConnectionToken: () => Promise<string>;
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
	getStripeConnectedReader: (terminal: TerminalInstance) => Promise<string | null>;

	// --- SDK callbacks ---
	onChangeConnectionStatus: (status: Reader.ConnectionStatus) => void;
	onChangePaymentStatus: (status: PaymentStatus) => void;
	onAvailableUpdate: (update: Reader.SoftwareUpdate) => void;
	onUpdateProgress: (progress: string) => void;
	onDidStartInstallingUpdate: (update: Reader.SoftwareUpdate) => void;
	onDidFinishInstallingUpdate: (error?: StripeError) => void;
	onDidDisconnect: (reason?: Reader.DisconnectReason) => void;
}

const useStripeStore = create<StripeStore>()(
	persist(
		(set, get) => ({
			connectedReader: null,
			readers: [],
			connectionStatus: "notConnected" as Reader.ConnectionStatus,
			isDiscovering: false,
			isConnecting: false,
			updateProgress: null,
			error: null,
			lastConnectedReaderSerial: null,

			paymentStatus: null,
			readerPaymentStatus: null,
			isCollecting: false,
			lastPaymentFailure: null,

			simulated: false,
			simulatedCard: null,

			setError: (message) => set({ error: message }),
			setIsCollecting: (val) => set({ isCollecting: val }),
			setPaymentStatus: (status) => set({ paymentStatus: status }),
			clearPaymentFailure: () => set({ lastPaymentFailure: null }),
			setSimulatedCard: (card) => set({ simulatedCard: card }),

			initialize: async (terminal) => {
				activeTerminal = terminal;
				if (terminal.getIsInitialized() === false) await terminal.initialize();

				// Armed, not run inline: initialize() may hand back a connection the native SDK
				// held across the JS restart, and that reaches the store through the mirror on
				// React's next render. Discovering before then makes the SDK reject with
				// "You must disconnect from reader before discovering readers".
				armRecovery(RECOVERY_BASE_BACKOFF_MS);
			},

			cleanup: () => {
				stopRecovery();
				activeTerminal = null;
			},

			discoverReaders: async (terminal) => {
				activeTerminal = terminal;
				const { connectedReader, isDiscovering, isConnecting } = get();
				if (connectedReader || isDiscovering || isConnecting) return;

				if (terminal.getIsInitialized() === false) await terminal.initialize();

				set({ isDiscovering: true });

				try {
					await terminal.cancelDiscovering().catch(() => {});

					await terminal.discoverReaders({
						discoveryMethod: DISCOVERY_METHOD,
						timeout: DISCOVERY_TIMEOUT_SECONDS,
						simulated: get().simulated,
					} as Parameters<TerminalInstance["discoverReaders"]>[0]);

					const { readers, isConnecting, connectedReader } = get();
					if (readers.length === 0 && !isConnecting && !connectedReader) {
						logConnectFailed(get().lastConnectedReaderSerial, "no_readers_discovered");
					}
				} finally {
					set({ isDiscovering: false });
				}
			},

			autoConnect: (terminal) => {
				const { connectedReader, isConnecting, readers, lastConnectedReaderSerial } = get();
				if (!terminal || connectedReader || isConnecting) return;

				// Prefer the reader we were last on; otherwise take the only one present.
				// Anything else is genuinely ambiguous and waits for a human.
				const target =
					readers.find(
						(r) => lastConnectedReaderSerial && r.serialNumber === lastConnectedReaderSerial,
					) ?? (readers.length === 1 ? readers[0] : undefined);

				if (target) void get().connectToReader(target, terminal);
			},

			connectToReader: async (reader, terminal) => {
				activeTerminal = terminal;
				if (get().isConnecting) return;
				const stripeLocationId =
					LocationStore.getState().selectedLocation?.stripe_location_id;

				if (!stripeLocationId) {
					const reason = "no_stripe_location_id";
					logConnectFailed(reader.serialNumber ?? null, reason);
					set({
						error:
							"Cannot connect to reader. Your selected location does not have a stripe location id set.",
					});
					return;
				}

				set({ isConnecting: true });
				try {
					if (terminal.getIsInitialized() === false) await terminal.initialize();

					// Connecting while discovery is live breaks the SDK's internal state.
					await terminal.cancelDiscovering().catch(() => {});

					/*
					autoReconnect is off deliberately. The SDK's own reconnect spends a fixed 60s
					trying to recover before it will report the disconnect, and holds the reader
					throughout — a full minute of the POS believing in a reader whose cable is out.
					That window is built for Bluetooth readers wandering out of range; a docked M2
					that drops has been unplugged. Our loop reconnects ~5s after the drop, so the
					SDK's retry buys nothing and costs the disconnect being invisible.
					*/
					const { reader: connected, error } = await terminal.connectReader({
						discoveryMethod: DISCOVERY_METHOD,
						reader,
						locationId: reader.locationId || stripeLocationId,
						autoReconnectOnUnexpectedDisconnect: false,
					} as Parameters<TerminalInstance["connectReader"]>[0]);

					if (error || !connected) {
						logConnectFailed(
							reader.serialNumber ?? null,
							error ? `connect_failed: ${error.message}` : "connect_returned_empty",
						);
						set({ error: error?.message ?? null });
						scheduleRecovery();
						return;
					}

					set({ lastConnectedReaderSerial: connected.serialNumber ?? null, error: null });
					log.info(device.reader_connected, {
						reader_serial: connected.serialNumber ?? null,
					});

					// A required update installs on connect; the reader is unusable until it finishes.
					if (
						reader.availableUpdate?.requiredAt != null &&
						reader.availableUpdate.requiredAt < new Date().toISOString()
					) {
						await get().updateReader(terminal);
					}
				} catch (error) {
					logConnectFailed(
						reader.serialNumber ?? null,
						`connect_threw: ${errorMessage(error)}`,
						error,
					);
					set({ error: errorMessage(error) });
					scheduleRecovery();
				} finally {
					set({ isConnecting: false });
				}
			},

			disconnectReader: async (terminal) => {
				// Only ever called from a deliberate user action in settings — Stripe's docs
				// warn against calling this to manage power. Stop the loop so it doesn't
				// immediately reconnect the reader the operator just disconnected.
				stopRecovery();
				try {
					await terminal.disconnectReader();
				} catch (error) {
					set({ error: errorMessage(error) });
				}
			},

			rebootReader: async (terminal) => {
				try {
					await terminal.rebootReader();
				} catch (error) {
					set({ error: errorMessage(error) });
				}
			},

			updateReader: async (terminal) => {
				try {
					await terminal.installAvailableUpdate();
				} catch (error) {
					set({ error: errorMessage(error) });
				}
			},

			recordPaymentFailure: async (details) => {
				set({
					lastPaymentFailure: details,
					error: details.message,
					paymentStatus: "failed",
				});

				log.error(payment.failed, {
					orderId: details.orderId ?? 0,
					amount: (details.amountCents ?? 0) / 100,
					method: "stripe_terminal",
					reason: details.message,
					phase: details.phase,
					code: details.code ?? null,
					decline_code: details.declineCode ?? null,
					payment_intent_id: details.paymentIntentId ?? null,
				});

				try {
					await apiFetch(`/pos-payment-failures`, {
						method: "POST",
						body: JSON.stringify(details),
					});
				} catch (reportError) {
					console.error(
						"[StripeStore] failed to report payment failure to backend:",
						reportError,
					);
				}
			},

			collectPaymentForOrder: async (
				terminal,
				orderId,
				tipAmount,
				preCreatedClientSecret,
			) => {
				if (get().isCollecting) return;
				set({ isCollecting: true, lastPaymentFailure: null });

				const readerSerialNumber = get().connectedReader?.serialNumber ?? null;
				let paymentIntentId: string | null = null;
				let amountCents: number | null = null;

				const fail = (error: unknown, phase: PaymentFailurePhase) =>
					get().recordPaymentFailure(
						buildPaymentFailureDetails(error, phase, {
							orderId,
							paymentIntentId,
							readerSerialNumber,
							amountCents,
						}),
					);

				try {
					if (!get().connectedReader) {
						await fail(
							new Error("No reader connected. Please connect to a reader in settings."),
							"unexpected",
						);
						return;
					}

					const clientSecret =
						preCreatedClientSecret ??
						(await get().getOrderPaymentIntent(orderId, tipAmount || 0)).clientSecret;

					if (!clientSecret) {
						await fail(new Error("No client secret returned"), "create_payment_intent");
						return;
					}

					const { paymentIntent, error: retrieveError } =
						await terminal.retrievePaymentIntent(clientSecret);

					if (retrieveError || !paymentIntent) {
						await fail(
							retrieveError ?? new Error("Failed to retrieve payment intent"),
							"retrieve_payment_intent",
						);
						return;
					}
					paymentIntentId = paymentIntent.id ?? null;
					amountCents = paymentIntent.amount ?? null;

					set({ paymentStatus: "processing" });

					// Cancelling surfaces as a CANCELED error below, which returns the flow
					// to its own outcome screen rather than navigating away mid-payment.
					const timeout = setTimeout(() => {
						void terminal.cancelCollectPaymentMethod();
					}, 30000);

					const collectResult = await terminal.collectPaymentMethod({ paymentIntent });
					clearTimeout(timeout);

					if (collectResult.error) {
						if (collectResult.error.code === ErrorCode.CANCELED) {
							set({ paymentStatus: null });
							return;
						}
						await fail(collectResult.error, "collect_payment_method");
						return;
					}

					const confirmResult = await terminal.confirmPaymentIntent({
						paymentIntent: collectResult.paymentIntent,
					});

					if (confirmResult.error) {
						paymentIntentId = collectResult.paymentIntent?.id ?? paymentIntentId;
						amountCents = collectResult.paymentIntent?.amount ?? amountCents;
						await fail(confirmResult.error, "confirm_payment_intent");
						return;
					}

					set({ paymentStatus: confirmResult.paymentIntent?.status ?? null });
				} catch (error) {
					await fail(error, "unexpected");
				} finally {
					set({ isCollecting: false });
				}
			},

			simulatePayment: async (result, terminal) => {
				const card = result === "success" ? "4242424242424242" : "4000000000000002";
				set({ simulatedCard: card });
				if (!terminal.setSimulatedCard) return;
				try {
					const response = await terminal.setSimulatedCard(card);
					if (response?.error) {
						set({ error: `Failed to simulate card: ${response.error.message}` });
					}
				} catch (error) {
					console.error("[StripeStore] simulatePayment threw:", error);
				}
			},

			getConnectionToken: async () => {
				const locationId = LocationStore.getState().selectedLocation?.location_id;
				if (!locationId) throw new Error("No location selected");

				const response = await apiFetch(`/connection-token`, {
					method: "POST",
					body: JSON.stringify({ locationId }),
				});

				if (!response.ok) {
					throw new Error(`Connection token request failed: ${response.status}`);
				}

				const body = await response.json();
				if (!body.secret) throw new Error("No secret in connection token response");
				return body.secret;
			},

			getOrderPaymentIntent: async (orderId, tipAmount, paymentAmountCents) => {
				const body: Record<string, unknown> = { orderId, tipAmount: tipAmount || 0 };
				if (paymentAmountCents != null) body.amount = paymentAmountCents;

				const response = await apiFetch(`/create-payment-intent`, {
					method: "POST",
					body: JSON.stringify(body),
				});

				if (!response.ok) {
					const err = await response.json();
					throw new Error(err.error || `Server error: ${response.status}`);
				}

				const data = await response.json();
				return {
					clientSecret: data.clientSecret,
					remainingBalance:
						typeof data.remainingBalance === "number" ? data.remainingBalance : undefined,
					chargeTotal:
						typeof data.charges?.total === "number" ? data.charges.total : undefined,
				};
			},

			getStripeConnectedReader: async (terminal) => {
				try {
					return JSON.stringify(await terminal.getConnectedReader());
				} catch (error) {
					return errorMessage(error);
				}
			},

			onChangeConnectionStatus: (status) => set({ connectionStatus: status }),

			onChangePaymentStatus: (status) => set({ readerPaymentStatus: status }),

			onAvailableUpdate: (update) => {
				const isRequired =
					update.requiredAt != null && update.requiredAt < new Date().toISOString();
				// A payment in flight owns the reader; the update installs on the next connect.
				if (!isRequired || get().isCollecting || !activeTerminal) return;
				void get().updateReader(activeTerminal);
			},

			onUpdateProgress: (progress) => set({ updateProgress: Number(progress) }),

			onDidStartInstallingUpdate: () => set({ updateProgress: 0 }),

			onDidFinishInstallingUpdate: (error) => {
				set({ updateProgress: null });
				if (error) set({ error: error.message });
			},

			onDidDisconnect: (reason) => {
				log.warn(device.reader_disconnected, {
					reader_serial: get().lastConnectedReaderSerial ?? null,
					reason: reason ?? "unknown",
				});
				set({ isConnecting: false });

				// A disconnect we asked for must not start a reconnect race.
				if (reason !== "disconnectRequested" && reason !== "rebootRequested") {
					armRecovery(RECOVERY_BASE_BACKOFF_MS);
				}
			},

		}),
		{
			name: "stripe",
			storage: createJSONStorage(() => AsyncStorage),
			partialize: (state) => ({
				lastConnectedReaderSerial: state.lastConnectedReaderSerial,
			}),
		},
	),
);

const useSetPaymentStatus = () => useStripeStore((state) => state.setPaymentStatus);
const useGetPaymentStatus = () => useStripeStore((state) => state.paymentStatus);
const useGetLastPaymentFailure = () => useStripeStore((state) => state.lastPaymentFailure);

export { useSetPaymentStatus, useGetPaymentStatus, useGetLastPaymentFailure };
export default useStripeStore;
