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
import { TerminalInstance } from "../utils";
import LocationStore from "../../universal/store/LocationStore";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getAuthHeaders } from "../../universal/utils/misc";
import { supabase } from "../utils/supabase";
import LogStore from "../../universal/store/LogStore";

let CommonError: any = { Canceled: "Canceled" };
let PaymentMethod: any;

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
	logLevel: number;

	// simulated states
	simulated: boolean;
	simulatedCard: string | null;
	setSimulatedCard: (card?: string) => void;

	connectedReader: Reader.Type | null;
	readers: Reader.Type[];
	isConnecting: boolean; // Track when we're actively connecting
	activeDiscoveryMethod: string | null;
	readerDiscoveryMethods: Record<string, string>; // maps serialNumber -> discoveryMethod

	connectionStatus: Reader.ConnectionStatus | null;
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

	// reader states information
	updateRequired: boolean;
	updateProgress: number | null; // where 0 is no progress and 1 is finished

	// functions that zorgo handles
	initialize: (terminal: TerminalInstance) => Promise<void>;
	discoverReaders: (terminal: TerminalInstance) => Promise<void>;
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
	setLogLevel: (level: number) => void;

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
	 * Incremented each time the SDK's built-in auto-reconnect fails.
	 * StripeInitializer watches this value and triggers a fresh discoverReaders
	 * cycle when it changes, supporting cross-interface recovery (e.g. USB → BT).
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
	onDidFailReaderReconnect: () => void;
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
	lastConnectedReaderSerial: null as string | null,
	lastConnectedDiscoveryMethod: null as string | null,
	connectionStatus: "notConnected" as Reader.ConnectionStatus,
	state: null,
	error: null,
	paymentIntent: null,
	updateRequired: false,
	updateProgress: null,
	paymentStatus: null,
	isCollecting: false,
	reconnectTrigger: 0,
};

const useStripeStore = create<StripeStore>()(
	persist(
		devtools((set, get) => ({
			...initialState,

			setLogLevel: (level: number) => set({ logLevel: level }),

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
				} else {
					if (get().logLevel <= 3) {
						console.error("Stripe error:", message);
					}
					LogStore.getState().error("[Stripe] " + message);
					set({ error: message });
					LogStore.getState().reportError(new Error(message), true);
				}
			},

			/**
			 * This function will initialize the readers and store them in the readers array.
			 * It will also serve as the sole determiner of the the "healthy" state. Think of this as an "everything" check.
			 */
			initialize: async (terminal: TerminalInstance) => {
				LogStore.getState().info("[Stripe] Initializing");
				set({ lastEvent: "initialize", state: "initializing" });

				if (terminal.getIsInitialized() === false) {
					await terminal.initialize();
				}


				/*
				when we rapidly refresh an app (like if we're developing), i found that there is a weird bug where the stripe sdk
				can get stuck running a command from before a refresh. clearing any stale connection attempts
				and old connection tokens prevents the sdk from freezing
				*/



				await get().fixStaleConnections(terminal, "initialize");

				const currentReader = get().connectedReader;
				if (currentReader) {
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
				await get().discoverReaders(terminal);
			},


			resetSDK: async (terminal: TerminalInstance) => {
				set({ lastEvent: "resetSDK", state: "initializing" });

				if (get().logLevel <= 1) {
					console.log("[StripeStore] Resetting SDK state...");
				}

				try {
					// Get current SDK status for logging
					let currentStatus: string = "unknown";
					try {
						currentStatus = await terminal.getConnectionStatus();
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
				} catch (error) {
					if (get().logLevel <= 3) {
						console.error("[StripeStore] Error resetting SDK:", error);
					}
				}
			},

			fixStaleConnections: async (terminal: TerminalInstance, caller?: string) => {
				if (terminal.getIsInitialized?.() === false) {
					return;
				}
				let sdkConnectedReader: Reader.Type | null = null;
				try {
					sdkConnectedReader = await terminal.getConnectedReader();
				} catch {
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
			},

			/**
			 * Discovers readers with USB prioritized over Bluetooth.
			 * On Android, attempts a short USB scan first. If USB readers are found,
			 * auto-connects or prompts selection without ever starting Bluetooth.
			 * Falls back to Bluetooth on iOS or when no USB readers are found.
			 */
			discoverReaders: async (terminal: TerminalInstance) => {
				LogStore.getState().info("[Stripe] Discovering readers");
				set({ lastEvent: "discoverReaders", state: "discovering" });

				if (terminal.getIsInitialized() === false) {
					await terminal.initialize();
					get().discoverReaders(terminal);
					return;
				}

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
					}, 3000);

					try {
						const { error } = await terminal.discoverReaders({
							discoveryMethod: "usb",
							simulated: false,
						});

						if (error && error.code !== ("USER_ERROR.CANCELED" as any)) {
							if (get().logLevel <= 2) {
								console.warn("[StripeStore] USB discovery error:", error.message);
							}
						}
					} catch (error) {
						if (get().logLevel <= 2) {
							console.warn("[StripeStore] USB discovery threw:", error);
						}
					} finally {
						clearTimeout(usbCancellationTimer);
					}

					const usbReaders = get().readers;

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
					get().setError("Bluetooth permissions are required to discover card readers");
					set({ state: "mustSelectReader" });
					return;
				}

			// 12-second window: BLE readers need up to ~10s after USB detach
			// before they start advertising over Bluetooth.
			const cancellationTimer = setTimeout(async () => {
				await get().cancelDiscovering(terminal);

				const readers = get().readers;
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
				}
				// If readers.length === 0 here, the periodic interval in
				// stripeContext will kick off another discoverReaders cycle.
			}, 12000);

				try {
					if (get().logLevel <= 1) {
						console.log(`[StripeStore] Starting Bluetooth discovery, simulated=${get().simulated}`);
					}

					const { error } = await terminal.discoverReaders({
						discoveryMethod: "bluetoothScan",
						simulated: get().simulated,
					});

					if (error && error.code !== ("USER_ERROR.CANCELED" as any)) {
						get().setError(error.message as string);
						return;
					}
				} catch (error) {
					get().setError(error as string);
				} finally {
					clearTimeout(cancellationTimer);
					set({ state: "mustSelectReader", activeDiscoveryMethod: null });
				}
			},

			cancelDiscovering: async (terminal: TerminalInstance) => {
				set({ lastEvent: "cancelDiscovering" });

				try {
					await terminal.cancelDiscovering();
				} catch (error) {
					get().setError(error as string);
				}
			},

			disconnectReader: async (terminal: TerminalInstance) => {
				set({ lastEvent: "disconnectReader" });
				try {
					await terminal.disconnectReader();
					set({ connectedReader: null });
					set({ state: "mustSelectReader" });
				} catch (error) {
					get().setError(error as string);
				}
			},

			rebootReader: async (terminal: TerminalInstance) => {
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
				if (get().logLevel <= 1) {
					console.log("connectToReader", reader.serialNumber);
				}

				set({ lastEvent: "connectToReader", isConnecting: true });

				const selectedLocation = LocationStore.getState().selectedLocation;

				const stripeLocationId =
					LocationStore.getState().selectedLocation?.stripe_location_id;

				if (!selectedLocation) {
					get().setError(
						"Please select a location before connecting to a reader",
					);
					set({ isConnecting: false });
					return;
				}

				if (!stripeLocationId) {
					get().setError(
						"Cannot connect to reader. Your selected location does not have a stripe location id set.",
					);
					set({ isConnecting: false });
					return;
				}

				try {
					if (!terminal.getIsInitialized()) {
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
						set({ connectedReader: reader }); // so that the optimistic update doesn't get broken

						try {
							await get().disconnectReader(terminal);
						} catch (error) {
							set({ connectedReader: await terminal.getConnectedReader() });
						}
					}

					const discoveryMethod =
						get().readerDiscoveryMethods[reader.serialNumber] ?? "bluetoothScan";

					// Check permissions before connecting for Bluetooth-based methods only
					if (discoveryMethod === "bluetoothScan") {
						const hasPermissions = await checkBluetoothPermissions();

						if (!hasPermissions) {
							get().setError(
								"Bluetooth permissions required to connect to reader",
							);
							set({ connectedReader: null, isConnecting: false });
							return;
						}
					}

					// optimistic update
					set({ connectedReader: reader });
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
						get().setError(error.message as string);

						if (get().logLevel <= 1) {
							console.log("error", error);
						}

						set({ connectedReader: null, isConnecting: false });

						return;
					}

					if (!connectedReader) {
						get().setError("Failed to connect to reader. Please try again.");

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
					set({ state: "healthy", isConnecting: false });
					get().setLastConnectedReader(
						connectedReader.serialNumber ?? null,
						discoveryMethod,
					);
					get().fixStaleConnections(terminal);
				} catch (error) {
					get().setError(error as string);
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
				set({ isCollecting: true, lastEvent: "collectPaymentForOrder" });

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
					set({ paymentStatus: "failed" });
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
				if (get().logLevel <= 1) {
					console.log("onChangeConnectionStatus", status);
				}
				set({ connectionStatus: status });
			},

			onAvailableUpdate: (update: Reader.SoftwareUpdate) => {
				set({ lastEvent: "onAvailableUpdate" });
				//   set({ update });
			},

			onUpdateProgress: (progress) => {
				set({ lastEvent: "onUpdateProgress" });
				set({ updateProgress: Number(progress) });
			},

			onDidFinishInstallingUpdate: (error: any) => {
				set({ lastEvent: "onDidFinishInstallingUpdate" });
				set({ updateProgress: null, updateRequired: false });
			},

			onDidStartInstallingUpdate: (update: Reader.SoftwareUpdate) => {
				set({ lastEvent: "onDidStartInstallingUpdate" });
				set({ updateProgress: 0 });
			},

			onDidDisconnect: (reason?: Reader.DisconnectReason) => {
				LogStore.getState().warn("[Stripe] Reader disconnected: " + (reason ?? "unknown"));
				if (get().logLevel <= 1) {
					console.log("onDidDisconnect", reason);
				}
				// Always increment reconnectTrigger on disconnect, not just on
				// onDidFailReaderReconnect. USB connections do NOT trigger the SDK's
				// built-in auto-reconnect (it only applies to Bluetooth), so
				// onDidFailReaderReconnect may never fire after a USB unplug.
				// StripeInitializer watches reconnectTrigger and starts a fresh
				// discoverReaders cycle after a settle delay.
				set((state) => ({
					lastEvent: "onDidDisconnect",
					readers: [],
					connectedReader: null,
					state: "mustSelectReader",
					reconnectTrigger: state.reconnectTrigger + 1,
				}));
			},

			onDidFailReaderReconnect: () => {
				// SDK's BT auto-reconnect gave up — trigger another discovery cycle.
				// reconnectTrigger was already incremented by onDidDisconnect, so we
				// increment again to start a second attempt once the BT settle time
				// has passed.
				LogStore.getState().warn("[Stripe] SDK auto-reconnect failed — triggering fresh discovery");
				if (get().logLevel <= 1) {
					console.log("onDidFailReaderReconnect - SDK auto-reconnect failed");
				}
				set((state) => ({
					lastEvent: "onDidFailReaderReconnect",
					reconnectTrigger: state.reconnectTrigger + 1,
				}));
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
	// iOS handles permissions via Info.plist, no runtime check needed
	if (Platform.OS === "ios") {
		return true;
	}

	// Android requires runtime permissions for Bluetooth
	/**
	 if (Platform.OS === "android") {
		try {
			// Check if permissions are already granted
			const scanGranted = await PermissionsAndroid.check(
				PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
			);
			const connectGranted = await PermissionsAndroid.check(
				PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
			);
			const locationGranted = await PermissionsAndroid.check(
				PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
			);

			if (scanGranted && connectGranted && locationGranted) {
				return true;
			}

			// Request permissions if not granted
			const results = await PermissionsAndroid.requestMultiple([
				PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
				PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
				PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
			]);

			const allGranted =
				results[PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN] ===
				PermissionsAndroid.RESULTS.GRANTED &&
				results[PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT] ===
				PermissionsAndroid.RESULTS.GRANTED &&
				results[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION] ===
				PermissionsAndroid.RESULTS.GRANTED;

			if (!allGranted) {
				// Show alert if permissions denied
				Alert.alert(
					"Bluetooth Permissions Required",
					"This app needs Bluetooth and Location permissions to connect to card readers. Please enable them in Settings.",
					[
						{ text: "Cancel", style: "cancel" },
						{
							text: "Open Settings",
							onPress: () => Linking.openSettings(),
						},
					],
				);
				return false;
			}

			return true;
		} catch (error) {
			console.error("Error checking Bluetooth permissions:", error);
			return false;
		}
	}
	 */


	// Default to true for other platforms (web, etc.)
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
export { useCollectPayments, useSetPaymentStatus, useGetPaymentStatus };
export default useStripeStore;
