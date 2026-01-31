import { create } from "zustand";
import { createJSONStorage, devtools, persist } from "zustand/middleware";
import type {
	CommonError as CommonErrorType,
	PaymentMethod as PaymentMethodType,
	Reader,
	PaymentIntent,
} from "@stripe/stripe-terminal-react-native";
import { API_BASE_URL } from "../../universal/constants";
import { Order } from "../../universal/interfaces";
import { router } from "expo-router";
import useCartStore from "../../universal/store/CartStore";
import { Platform, PermissionsAndroid, Alert, Linking } from "react-native";
import { TerminalInstance } from "../utils";
import { supabase } from "../utils/supabase";
import LocationStore from "../../universal/store/LocationStore";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getAuthHeaders } from "../../universal/utils/misc";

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
	fixStaleConnections: (terminal: TerminalInstance) => Promise<void>;
	setError: (message: string | null, terminal?: TerminalInstance) => void;
	updateReader: (terminal: TerminalInstance) => Promise<void>;

	legacyCollectPayment: (terminal: TerminalInstance) => Promise<void>;
	legacyGetOrderPaymentIntent: (order: Order) => Promise<string>;

	collectPayment: (terminal: TerminalInstance) => Promise<void>;
	collectPaymentForOrder: (
		terminal: TerminalInstance,
		orderId: number,
		tipAmount?: number,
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
	) => Promise<string>;
	getConnectionToken: () => Promise<string>;
	getStripeConnectedReader: (
		terminal: TerminalInstance,
	) => Promise<string | null>;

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
	logLevel: 3, // 1 for information, 2 for warnings, 3 for errors
	simulated: true,
	simulatedCard: null,
	connectedReader: null,
	readers: [],
	isDiscovering: false,
	connectionStatus: "notConnected" as Reader.ConnectionStatus,
	state: null,
	error: null,
	paymentIntent: null,
	updateRequired: false,
	updateProgress: null,
	paymentStatus: null,
};

const useStripeStore = create<StripeStore>()(
	persist(
		devtools((set, get) => ({
			...initialState,

			setLogLevel: (level: number) => set({ logLevel: level }),

			/**
			 * Dual-purpose erwror handler
			 * - Pass string: sets error and state to "error"
			 * - Pass null: clears error and re-initializes if terminal provided
			 */
			setError: (message: string | null, terminal?: TerminalInstance) => {
				if (message === null) {
					set({ error: null });
				} else {
					if (get().logLevel <= 3) {
						console.error("Stripe error:", message);
					}
					set({ error: message });
				}
			},

			/**
			 * This function will initialize the readers and store them in the readers array.
			 * It will also serve as the sole determiner of the the "healthy" state. Think of this as an "everything" check.
			 */
			initialize: async (terminal: TerminalInstance) => {
				set({ lastEvent: "initialize" });

				if (terminal.getIsInitialized() === false) {
					await terminal.initialize();
				}

				await get().fixStaleConnections(terminal);

				const currentReader = get().connectedReader;
				if (get().readers.length == 0 && !currentReader) {
					get().discoverReaders(terminal);
					set({ state: "mustSelectReader" });
				} else if (currentReader) {
					if (get().logLevel <= 1) {
						console.log(
							"Initialize found connected reader, setting state to healthy",
						);
					}
					set({ state: "healthy" });
				}
			},

			fixStaleConnections: async (terminal: TerminalInstance) => {
				const { connectedReader, connectionStatus } = get();

				if (
					connectionStatus == "notConnected" && // stripe status is not connected
					connectedReader // store status is connected
				) {
					if (get().logLevel <= 1) {
						console.log(
							"Attempting to reconnect to stored reader:",
							connectedReader.serialNumber,
						);
					}

					// Re-use discovery logic to ensure the SDK "sees" the reader before we try to connect
					await get().discoverReaders(terminal);

					await get().connectToReader(connectedReader as Reader.Type, terminal);
				} else if (
					!connectedReader && // store status is not connected
					connectionStatus == "connected" // stripe status is connected
				) {
					const connectedReader = await terminal.getConnectedReader();
					set({ connectedReader });
				}
			},

			/**
			 * This function will run the discover readers function
			 */
			discoverReaders: async (terminal: TerminalInstance) => {
				set({ lastEvent: "discoverReaders" });

				// make sure its initialized
				if (terminal.getIsInitialized() === false) {
					await terminal.initialize();
					get().discoverReaders(terminal); // do not proceed unles initialized
					return;
				}

				// Only disconnect if we are actually connected according to the SDK
				// This prevents clearing the 'connectedReader' store state during reconnection/init
				if (get().connectedReader && get().connectionStatus === "connected") {
					await get().disconnectReader(terminal);
				}

				// check bluetooth + location permissions
				const hasPermissions = await checkBluetoothPermissions();
				if (!hasPermissions) {
					get().setError(
						"Bluetooth permissions are required to discover card readers",
					);
					return;
				}

				// Set up cancellation timer BEFORE starting discovery
				const cancellationTimer = setTimeout(async () => {
					await get().cancelDiscovering(terminal);

					// auto connect if there's exactly one reader
					if (get().readers.length == 1) {
						await get().connectToReader(get().readers[0], terminal);
					} else if (get().readers.length > 1) {
						set({ state: "mustSelectReader" });
					}
				}, 5000);

				try {
					const { error } = await terminal.discoverReaders({
						discoveryMethod: "bluetoothScan",
						simulated: get().simulated,
					});

					// Check SDK error response
					if (error && error.code !== ("USER_ERROR.CANCELED" as any)) {
						get().setError(error.message as string);
						return;
					}

					// updating of readers array is handled in @onUpdateDiscoveredReaders
				} catch (error) {
					get().setError(error as string);
				} finally {
					// Ensure we always clear the timer
					clearTimeout(cancellationTimer);
					set({ state: "mustSelectReader" });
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

				set({ lastEvent: "connectToReader" });

				const selectedLocation = LocationStore.getState().selectedLocation;

				const stripeLocationId =
					LocationStore.getState().selectedLocation?.stripe_location_id;

				if (!selectedLocation) {
					get().setError(
						"Please select a location before connecting to a reader",
					);

					return;
				}

				if (!stripeLocationId) {
					get().setError(
						"Cannot connect to reader. Your selected location does not have a stripe location id set.",
					);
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

						set({ state: "healthy" });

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

					// optimistic update
					set({ connectedReader: reader });
					const { reader: connectedReader, error } =
						await terminal.connectReader(
							{
								reader,
								autoReconnectOnUnexpectedDisconnect: true,
								locationId: stripeLocationId,
							},
							"bluetoothScan",
						);

					// Check SDK error response

					if (error) {
						get().setError(error.message as string);

						if (get().logLevel <= 1) {
							console.log("error", error);
						}

						set({ connectedReader: null });

						return;
					}

					if (!connectedReader) {
						get().setError("Failed to connect to reader. Please try again.");

						set({ connectedReader: null });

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

					set({ state: "healthy" });
				} catch (error) {
					get().setError(error as string);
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

			getOrderPaymentIntent: async (orderId: number, tipAmount?: number) => {
				set({ lastEvent: "getOrderPaymentIntent" });

				try {
					if (get().logLevel <= 1) {
						console.log("Getting payment intent for order:", orderId);
						console.log(`${API_BASE_URL}/create-payment-intent`);
					}

					const headers = await getAuthHeaders();
					const response = await fetch(
						`${API_BASE_URL}/create-payment-intent`,
						{
							method: "POST",
							headers,
							body: JSON.stringify({ orderId, tipAmount: tipAmount || 0 }),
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

			legacyCollectPayment: async (terminal: TerminalInstance) => {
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

					set({ paymentStatus: confirmResult.paymentIntent?.status });
				} catch (error) {
					if (get().logLevel <= 3) {
						console.error("Payment processing error:", error);
					}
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
					const backendPaymentIntent = await get().getOrderPaymentIntent(
						orderId,
						tipAmount,
					);

					if (get().logLevel <= 1) {
						console.log("backendPaymentIntent", backendPaymentIntent);
					}

					if (!backendPaymentIntent) {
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

					set({ paymentStatus: confirmResult.paymentIntent?.status });
				} catch (error) {
					if (get().logLevel <= 3) {
						console.error("Payment processing error:", error);
					}
					set({ paymentStatus: "failed" });
				}
			},

			collectPaymentForOrder: async (
				terminal: TerminalInstance,
				orderId: number,
				tipAmount?: number,
			) => {
				set({ lastEvent: "collectPaymentForOrder" });

				if (!get().connectedReader) {
					if (get().logLevel <= 3) {
						console.error("Cannot collect payment: No reader connected.");
					}

					get().setError(
						"No reader connected. Please connect to a reader in settings.",
					);

					return;
				}

				try {
					if (get().logLevel <= 1) {
						console.log("Collecting payment for existing order:", orderId);
					}

					// Get payment intent for the existing order
					const backendPaymentIntent = await get().getOrderPaymentIntent(
						orderId,
						tipAmount || 0,
					);

					if (get().logLevel <= 1) {
						console.log("backendPaymentIntent", backendPaymentIntent);
					}

					if (!backendPaymentIntent) {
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

					set({ paymentStatus: confirmResult.paymentIntent?.status });
				} catch (error) {
					if (get().logLevel <= 3) {
						console.error("Payment processing error:", error);
					}
					set({ paymentStatus: "failed" });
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
				const locationId =
					LocationStore.getState().selectedLocation?.location_id;

				if (get().logLevel <= 1) {
					console.log(
						"[StripeStore] Getting connection token. LocationID:",
						locationId,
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

				get().logLevel <= 1 && console.log("[StripeStore] User is signed in", data.session.access_token, "fetching connection token...");

				try {
					if (get().logLevel <= 1) {
						console.log(
							`[StripeStore] Fetching from ${API_BASE_URL}/connection-token with locationId: ${locationId}`,
						);
					}

					// make the request with location id
					const headers = await getAuthHeaders();
					console.log("headers", headers);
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
					get().setError(`Failed to connect to Stripe: ${error as string}`);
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
			 * This function will update the readers array in the store every time the readers array is updated
			 */
			onUpdateDiscoveredReaders: (readers: Reader.Type[]) => {
				if (get().logLevel <= 1) {
					console.log("onUpdateDiscoveredReaders", readers.length);
				}
				set({ lastEvent: "onUpdateDiscoveredReaders" });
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
				if (get().logLevel <= 1) {
					console.log("onDidDisconnect", reason);
				}
				set({ lastEvent: "onDidDisconnect" });
				// fixStaleConnections will be called by the interval or next payment attempt
			},

			onDidFailReaderReconnect: () => {
				if (get().logLevel <= 1) {
					console.log("onDidFailReaderReconnect - SDK auto-reconnect failed");
				}
				set({ lastEvent: "onDidFailReaderReconnect" });
			},
		})),
		{
			name: "stripe",
			storage: createJSONStorage(() => AsyncStorage),
			partialize: (state) => {
				return {
					connectedReader: state.connectedReader,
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
