import { create } from "zustand";
import { devtools, persist } from "zustand/middleware";
import { Reader } from "@stripe/stripe-terminal-react-native";
import { API_BASE_URL } from "../constants";
import { Order } from "../interfaces";
import type { TerminalInstance } from "../lib/stripeContext";

// all the functions in this file will take the terminal reference as a parameter so that they can hide all the logic while obeying the rules of hooks + sdk
interface StripeStore {
    connectedReader: Reader.Type | null;
    readers: Reader.Type[];

    connectionStatus: Reader.ConnectionStatus | null;
    state: // displays non-mutually exclusive states
    | "mustDiscoverReaders"
    | "mustSelectReader"
    | "mustUpdate"
    | "updating"
    | "error"
    | "healthy"
    | null;

    error: string | null;

    // update information
    update: Reader.SoftwareUpdate | null; // if this is not null, the reader must be updated
    updateProgress: number | null; // where 0 is no progress and 1 is finished

    // functions that zorgo handles
    initialize: (terminal: TerminalInstance) => Promise<void>;
    discoverReaders: (terminal: TerminalInstance) => Promise<void>;
    connectToReader: (reader: Reader.Type, terminal: TerminalInstance) => void;
    cancelDiscovering: (terminal: TerminalInstance) => Promise<void>;
    disconnectReader: (terminal: TerminalInstance) => Promise<void>;
    rebootReader: (terminal: TerminalInstance) => Promise<void>;
    setError: (message: string | null, terminal?: TerminalInstance) => void;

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

const initialState = {
    connectedReader: null,
    readers: [],
    isDiscovering: false,
    connectionStatus: "notConnected" as Reader.ConnectionStatus,
    state: null,
    error: null,
    update: null,
    updateProgress: null,
};

const useStripeStore = create<StripeStore>()(
    devtools(
        persist(
            (set, get) => ({
                ...initialState,

                /**
                 * Dual-purpose error handler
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
                    // check for error state FIRST - if error exists, stay in error state
                    if (get().error) {
                        set({ state: "error" });
                        return;
                    }
                    // check for cached reader connection
                    if (
                        get().connectionStatus == "notConnected" &&
                        get().connectedReader
                    ) {
                        try {
                            await terminal.connectReader(
                                { reader: get().connectedReader as Reader.Type },
                                "bluetoothScan"
                            );
                        } catch (error) {
                            set({ connectedReader: null });
                            get().setError(error as string);
                            return;
                        }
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
                        get().connectionStatus == "notConnected"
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
                        set({ state: "healthy" });
                    }
                },

                /**
                 * This function will run the discover readers function
                 */
                discoverReaders: async (terminal: TerminalInstance) => {
                    try {
                        const { error } = await terminal.discoverReaders({
                            discoveryMethod: "bluetoothScan",
                            simulated: true,
                            locationId: "tml_GFgQ1wpxXomuKE", // TODO: Implement get locationId from the userSlice
                            timeout: 10000,
                        });

                        // Check SDK error response
                        if (error) {
                            get().setError(error.message as string);
                            return;
                        }

                        // updating of readers array is handled in @onUpdateDiscoveredReaders
                    } catch (error) {
                        get().setError(error as string);
                    }
                },

                cancelDiscovering: async (terminal: TerminalInstance) => {
                    try {
                        await terminal.cancelDiscovering();
                    } catch (error) {
                        get().setError(error as string);
                    }
                },

                disconnectReader: async (terminal: TerminalInstance) => {
                    try {
                        await terminal.disconnectReader();

                        get().initialize(terminal);
                    } catch (error) {
                        get().setError(error as string);
                    }
                },

                rebootReader: async (terminal: TerminalInstance) => {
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
                    try {
                        const { error } = await terminal.connectReader(
                            { reader },
                            "bluetoothScan"
                        );

                        // Check SDK error response
                        if (error) {
                            get().setError(error.message as string);
                            return;
                        }

                        // rerun initialize to check if the reader is healthy
                        get().initialize(terminal);
                    } catch (error) {
                        get().setError(error as string);
                    }
                },

                getOrderPaymentIntent: async (order: Order) => {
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

                /**
                 * this function will return the connection token so that it can be used as a provider
                 */
                getConnectionToken: async () => {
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
                    }
                },

                /**
                 * This function will update the readers array in the store every time the readers array is updated
                 */
                onUpdateDiscoveredReaders: (readers: Reader.Type[]) => {
                    set({ readers });
                },

                onChangeConnectionStatus: (status: Reader.ConnectionStatus) => {
                    set({ connectionStatus: status });
                },

                onAvailableUpdate: (update: Reader.SoftwareUpdate) => {
                    set({ update });
                },

                onUpdateProgress: (progress: string) => {
                    set({ updateProgress: Number(progress) });
                },

                onDidFinishInstallingUpdate: (error: any) => {
                    set({ updateProgress: null });
                    set({ update: null });
                },

                onDidStartInstallingUpdate: (update: Reader.SoftwareUpdate) => {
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
