import { create } from "zustand";
import { devtools, persist } from "zustand/middleware";
import {
  CommonError,
  PaymentMethod,
  Reader,
} from "@stripe/stripe-terminal-react-native";
import { API_BASE_URL } from "../constants";
import { Order } from "../interfaces";
import type { TerminalInstance } from "../lib/stripeContext";
import { PaymentIntent } from "@stripe/stripe-terminal-react-native";
import { router } from "expo-router";
import useCartStore from "./CartStore";
import { Platform, PermissionsAndroid, Alert, Linking } from "react-native";

// all the functions in this file will take the terminal reference as a parameter so that they can hide all the logic while obeying the rules of hooks + sdk
interface StripeStore {
  simulated: boolean;
  connectedReader: Reader.Type | null;
  readers: Reader.Type[];

  connectionStatus: Reader.ConnectionStatus | null;
  state: // displays non-mutually exclusive states
  | "initializing"
    | "mustDiscoverReaders"
    | "mustSelectReader"
    | "mustUpdate"
    | "updating"
    | "error"
    | "healthy"
    | null;
  lastEvent?: string; // used for logging actions
  paymentStatus: PaymentIntent.Status | "pending" | null;

  error: string | null;

  // update information
  update: Reader.SoftwareUpdate | null; // if this is not null, the reader must be updated
  updateProgress: number | null; // where 0 is no progress and 1 is finished

  // functions that zorgo handles
  initialize: (terminal: TerminalInstance) => Promise<void>;
  discoverReaders: (terminal: TerminalInstance) => Promise<void>;
  connectToReader: (
    reader: Reader.Type,
    terminal: TerminalInstance
  ) => Promise<void>;
  cancelDiscovering: (terminal: TerminalInstance) => Promise<void>;
  disconnectReader: (terminal: TerminalInstance) => Promise<void>;
  rebootReader: (terminal: TerminalInstance) => Promise<void>;
  setError: (message: string | null, terminal?: TerminalInstance) => void;
  collectPayment: (terminal: TerminalInstance) => Promise<void>;
  simulatePayment: (
    result: "fail" | "success",
    terminal: TerminalInstance
  ) => Promise<void>;

  // providers from our backend
  getOrderPaymentIntent: (order: Order) => Promise<string>;
  getConnectionToken: () => Promise<string>;

  // callbacks from the sdk
  onUpdateDiscoveredReaders: (readers: Reader.Type[]) => void;
  onChangeConnectionStatus: (status: Reader.ConnectionStatus) => void;
  onAvailableUpdate: (update: Reader.SoftwareUpdate) => void;
  onUpdateProgress: (progress: string) => void;
  onDidFinishInstallingUpdate: (error: any) => void;
  onDidStartInstallingUpdate: (update: Reader.SoftwareUpdate) => void;
}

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
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN
      );
      const connectGranted = await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT
      );
      const locationGranted = await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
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
          ]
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

const initialState = {
  connectedReader: null,
  readers: [],
  isDiscovering: false,
  connectionStatus: "notConnected" as Reader.ConnectionStatus,
  state: null,
  error: null,
  paymentIntent: null,
  update: null,
  updateProgress: null,
  paymentStatus: null,
  simulated: true,
};

const useStripeStore = create<StripeStore>()(
  devtools(
    persist(
      (set, get) => ({
        ...initialState,

        /**
         * Dual-purpose erwror handler
         * - Pass string: sets error and state to "error"
         * - Pass null: clears error and re-initializes if terminal provided
         */
        setError: (message: string | null, terminal?: TerminalInstance) => {
          if (message === null) {
            set({ error: null });
            if (terminal) {
              get().initialize(terminal);
            }
          } else {
            console.error("Stripe error:", message);
            set({ error: message, state: "error" });
          }
        },

        /**
         * This function will initialize the readers and store them in the readers array.
         * It will also serve as the sole determiner of the the "healthy" state. Think of this as an "everything" check.
         */
        initialize: async (terminal: TerminalInstance) => {
          set({ lastEvent: "initialize" });

          // check for error state FIRST - if error exists, stay in error state
          if (get().error) {
            set({ state: "error" });
            return;
          }

          // check if client has latest reader cached
          if (
            get().connectionStatus == "notConnected" &&
            get().connectedReader
          ) {
            await get().connectToReader(
              get().connectedReader as Reader.Type,
              terminal
            );
          } else if (
            // check if client's stored reader is stale
            !get().connectedReader &&
            get().connectionStatus == "connected"
          ) {
            const connectedReader = await terminal.getConnectedReader();
            set({ connectedReader });
          } else if (
            // check for mustDiscoverReaders
            get().connectionStatus == "notConnected" &&
            !get().connectedReader
          ) {
            set({ state: "mustDiscoverReaders" });
            get().discoverReaders(terminal);
          } else if (
            // check for mustSelectReader
            get().readers.length > 0 &&
            !get().connectedReader
          ) {
            set({ state: "mustSelectReader" });
            return;
          } else if (
            // check for mustUpdate
            get().update &&
            get().update?.requiredAt! < new Date().toISOString()
          ) {
            set({ state: "mustUpdate" });
            return;
          } else if (
            // check for updating
            get().updateProgress !== null
          ) {
            set({ state: "updating" });
            return;
          } else {
            // only if it gets through EVERY health check is it healthy
            console.log("NO UPDATE", get().update);
            console.log("CONNECTED READER", get().connectedReader?.deviceType);
            set({ state: "healthy" });
          }
        },

        /**
         * This function will run the discover readers function
         */
        discoverReaders: async (terminal: TerminalInstance) => {
          set({ lastEvent: "discoverReaders" });
          await terminal.initialize();

          // check bluetooth + location permissions
          const hasPermissions = await checkBluetoothPermissions();
          if (!hasPermissions) {
            get().setError(
              "Bluetooth permissions are required to discover card readers"
            );
            return;
          }

          // Set up cancellation timer BEFORE starting discovery
          const cancellationTimer = setTimeout(() => {
            get().cancelDiscovering(terminal);
          }, 1000);

          try {
            const { error } = await terminal.discoverReaders({
              discoveryMethod: "bluetoothScan",
              simulated: get().simulated,
              locationId: "tml_GFgQ1wpxXomuKE", // TODO: Implement get locationId from the userSlice
            });

            // Check SDK error response
            if (
              error &&
              error.code !== ("USER_ERROR.CANCELED" as CommonError)
            ) {
              console.log("error", error);
              get().setError(error.message as string);
              return;
            }

            // updating of readers array is handled in @onUpdateDiscoveredReaders
          } catch (error) {
            get().setError(error as string);
          } finally {
            // Ensure we always clear the timer
            clearTimeout(cancellationTimer);
          }
        },

        cancelDiscovering: async (terminal: TerminalInstance) => {
          set({ lastEvent: "cancelDiscovering" });
          try {
            await terminal.cancelDiscovering();
          } catch (error) {
            get().setError(error as string);
          } finally {
            get().initialize(terminal);
          }
        },

        disconnectReader: async (terminal: TerminalInstance) => {
          set({ lastEvent: "disconnectReader" });
          try {
            await terminal.disconnectReader();

            get().initialize(terminal);
          } catch (error) {
            get().setError(error as string);
          }
        },

        rebootReader: async (terminal: TerminalInstance) => {
          set({ lastEvent: "rebootReader" });
          try {
            await terminal.rebootReader();

            get().initialize(terminal);
          } catch (error) {
            get().setError(error as string);
          }
        },

        connectToReader: async (
          reader: Reader.Type,
          terminal: TerminalInstance
        ) => {
          set({ lastEvent: "connectToReader" });

          console.log("connecting to reader", reader);
          console.log("terminal", terminal);
          try {

			// check for connected reader + disconnect
			if (get().connectedReader) {
				await get().disconnectReader(terminal);
			}

			const { error } = await terminal.connectReader(
              { reader },
              "bluetoothScan"
            );

            // Check SDK error response
            if (error) {
              get().setError(error.message as string);
              return;
            }

            console.log("connected reader", reader);
            set({ connectedReader: reader });

            // rerun initialize to check if the reader is healthy
            get().initialize(terminal);
          } catch (error) {
            get().setError(error as string);
          }
        },

        getOrderPaymentIntent: async (order: Order) => {
          set({ lastEvent: "getOrderPaymentIntent" });
          try {
            console.log("Getting order payment intent");
            console.log(`${API_BASE_URL}/create-payment-intent`);
            const response = await fetch(
              `${API_BASE_URL}/create-payment-intent`,
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ order }),
              }
            );
            const data = await response.json();
            console.log("data", data);
            console.log("order", order);
            return data.clientSecret;
          } catch (error) {
            console.error("Error getting order payment intent:", error);
            throw error;
          }
        },

        collectPayment: async (terminal: TerminalInstance) => {
          try {
            // Step 1: Get payment intent for the working order from backend
            const currentOrder = useCartStore.getState().workingOrder;
            const backendPaymentIntent =
              await get().getOrderPaymentIntent(currentOrder);

            // Step 2: Retrieve the PaymentIntent through the Terminal SDK
            // This adds the sdkUuid field that Stripe Terminal requires
            const { paymentIntent, error: retrieveError } =
              await terminal.retrievePaymentIntent(backendPaymentIntent);

            if (retrieveError || !paymentIntent) {
              console.error("Error retrieving payment intent:", retrieveError);
              return;
            }

            // Step 3: Collect payment method on the connected reader. Stays here until user pays or for 30 seconds, wherein itll reset the payment.
            const timeout = setTimeout(() => {
              terminal.cancelCollectPaymentMethod();
              router.push("/cart"); // redirect to cart screen
            }, 30000);

            set({ paymentStatus: "pending" });
            const collectResult = await terminal.collectPaymentMethod({
              paymentIntent: paymentIntent, // Now using Terminal SDK PaymentIntent with sdkUuid
            });

            clearTimeout(timeout);

            if (collectResult.error) {
              console.error(
                "Error collecting payment method:",
                collectResult.error
              );
              return;
            }

            // Step 4: Confirm the payment
            const confirmResult = await terminal.confirmPaymentIntent({
              paymentIntent: collectResult.paymentIntent, // Use the PaymentIntent from collectResult
            });
            if (confirmResult.error) {
              console.error(
                "Error confirming payment intent:",
                confirmResult.error
              );
              return;
            }

            set({ paymentStatus: confirmResult.paymentIntent?.status });
          } catch (error) {
            console.error("Payment processing error:", error);
          }
        },

        simulatePayment: async (
          result: "fail" | "success",
          terminal: TerminalInstance
        ) => {
          if (result == "success") {
            terminal.setSimulatedCard("4242424242424242");
          }
        },

        /**
         * this function will return the connection token so that it can be used as a provider
         */
        getConnectionToken: async () => {
          set({ lastEvent: "getConnectionToken" });
          try {
            const response = await fetch(`${API_BASE_URL}/connection-token`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                locationId: 1, // TODO: get locationId from user
              }),
            });
            const { secret } = await response.json();
            return secret;
          } catch (error) {
            get().setError(`Failed to connect to Stripe: ${error as string}`);
            throw error;
          } finally {
			
		  }
        },

        /**
         * This function will update the readers array in the store every time the readers array is updated
         */
        onUpdateDiscoveredReaders: (readers: Reader.Type[]) => {
          console.log("onUpdateDiscoveredReaders", readers.length);
          set({ lastEvent: "onUpdateDiscoveredReaders" });
          set({ readers });
        },

        onChangeConnectionStatus: (status: Reader.ConnectionStatus) => {
          set({ lastEvent: "onChangeConnectionStatus" });
          set({ connectionStatus: status });
        },

        onAvailableUpdate: (update: Reader.SoftwareUpdate) => {
          set({ lastEvent: "onAvailableUpdate" });
          //   set({ update });
        },

        onUpdateProgress: (progress: string) => {
          set({ lastEvent: "onUpdateProgress" });
          set({ updateProgress: Number(progress) });
        },

        onDidFinishInstallingUpdate: (error: any) => {
          set({ lastEvent: "onDidFinishInstallingUpdate" });
          set({ updateProgress: null, update: null });
        },

        onDidStartInstallingUpdate: (update: Reader.SoftwareUpdate) => {
          set({ lastEvent: "onDidStartInstallingUpdate" });
          set({ update });
        },
      }),
      {
        name: "stripe-storage",
        partialize: (state) => {
          return {
            connectedReader: state.connectedReader,
          };
        },
      }
    )
  )
);

export default useStripeStore;
