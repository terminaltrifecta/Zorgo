import { create } from "zustand";
import { cashDrawerService, CashDrawerInfo, CashDrawerStatus } from "@/app/lib/cashDrawerService";

interface CashDrawerState {
    // Device management
    availableDrawers: CashDrawerInfo[];
    selectedDrawer: CashDrawerInfo | null;
    drawerStatus: CashDrawerStatus | null;

    // Connection state
    isConnected: boolean;
    isDiscovering: boolean;
    isConnecting: boolean;

    // Error handling
    error: string | null;
    lastError: string | null;

    // Actions
    discoverDrawers: () => Promise<void>;
    selectDrawer: (drawer: CashDrawerInfo) => Promise<void>;
    connectToDrawer: (deviceName: string) => Promise<void>;
    openDrawer: (deviceName?: string) => Promise<void>;
    getDrawerStatus: (deviceName: string) => Promise<void>;
    enableBluetoothDiscovery: () => Promise<void>;
    stopBluetoothDiscovery: () => Promise<void>;
    autoConnectDrawer: () => Promise<void>;

    // Utility actions
    clearError: () => void;
    resetState: () => void;
    setError: (error: string) => void;
}

export const useCashDrawerStore = create<CashDrawerState>()(
    (set, get) => ({
        // Initial state
        availableDrawers: [],
        selectedDrawer: null,
        drawerStatus: null,
        isConnected: false,
        isDiscovering: false,
        isConnecting: false,
        error: null,
        lastError: null,

        // Discover available cash drawers
        discoverDrawers: async () => {
            if (!cashDrawerService.isAvailable()) {
                set({ error: "Cash drawer service not available on this platform" });
                return;
            }

            try {
                set({ isDiscovering: true, error: null });
                const drawers = await cashDrawerService.discoverCashDrawers();
                set({
                    availableDrawers: drawers,
                    isDiscovering: false
                });
                console.log(`[CASH_DRAWER_STORE] Found ${drawers.length} cash drawers`);
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : "Failed to discover cash drawers";
                console.error("[CASH_DRAWER_STORE] Discovery failed:", errorMessage);
                set({
                    error: errorMessage,
                    lastError: errorMessage,
                    isDiscovering: false
                });
            }
        },

        // Select a specific drawer
        selectDrawer: async (drawer: CashDrawerInfo) => {
            try {
                set({ selectedDrawer: drawer, error: null });
                console.log(`[CASH_DRAWER_STORE] Selected drawer: ${drawer.deviceName}`);

                // Automatically try to get status
                await get().getDrawerStatus(drawer.deviceName);
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : "Failed to select drawer";
                console.error("[CASH_DRAWER_STORE] Failed to select drawer:", errorMessage);
                set({ error: errorMessage, lastError: errorMessage });
            }
        },

        // Connect to a specific drawer
        connectToDrawer: async (deviceName: string) => {
            if (!cashDrawerService.isAvailable()) {
                set({ error: "Cash drawer service not available on this platform" });
                return;
            }

            try {
                set({ isConnecting: true, error: null });

                const hasPermission = await cashDrawerService.requestPermission(deviceName);

                if (hasPermission) {
                    set({ isConnected: true });
                    console.log(`[CASH_DRAWER_STORE] Connected to drawer: ${deviceName}`);

                    // Update status after connection
                    await get().getDrawerStatus(deviceName);
                } else {
                    console.log(`[CASH_DRAWER_STORE] Permission requested for: ${deviceName}`);
                    set({ error: "Permission requested - please approve in system settings" });
                }
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : "Failed to connect to drawer";
                console.error("[CASH_DRAWER_STORE] Connection failed:", errorMessage);
                set({
                    error: errorMessage,
                    lastError: errorMessage,
                    isConnected: false
                });
            } finally {
                set({ isConnecting: false });
            }
        },

        // Open cash drawer
        openDrawer: async (deviceName?: string) => {
            const { selectedDrawer } = get();
            const targetDevice = deviceName || selectedDrawer?.deviceName;

            if (!targetDevice) {
                set({ error: "No cash drawer selected or specified" });
                return;
            }

            if (!cashDrawerService.isAvailable()) {
                set({ error: "Cash drawer service not available on this platform" });
                return;
            }

            try {
                set({ error: null });
                const success = await cashDrawerService.openCashDrawer(targetDevice);

                if (success) {
                    console.log(`[CASH_DRAWER_STORE] Successfully opened drawer: ${targetDevice}`);
                } else {
                    set({ error: "Failed to open cash drawer" });
                }
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : "Failed to open cash drawer";
                console.error("[CASH_DRAWER_STORE] Failed to open drawer:", errorMessage);
                set({
                    error: errorMessage,
                    lastError: errorMessage
                });
            }
        },

        // Get drawer status
        getDrawerStatus: async (deviceName: string) => {
            if (!cashDrawerService.isAvailable()) {
                set({ error: "Cash drawer service not available on this platform" });
                return;
            }

            try {
                const status = await cashDrawerService.getCashDrawerStatus(deviceName);
                set({
                    drawerStatus: status,
                    isConnected: status.isConnected,
                    error: null
                });
                console.log(`[CASH_DRAWER_STORE] Status updated for ${deviceName}:`, status);
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : "Failed to get drawer status";
                console.error("[CASH_DRAWER_STORE] Failed to get status:", errorMessage);
                set({
                    error: errorMessage,
                    lastError: errorMessage
                });
            }
        },

        // Enable Bluetooth discovery
        enableBluetoothDiscovery: async () => {
            if (!cashDrawerService.isAvailable()) {
                set({ error: "Cash drawer service not available on this platform" });
                return;
            }

            try {
                set({ error: null });
                const success = await cashDrawerService.enableBluetoothDiscovery();

                if (success) {
                    console.log("[CASH_DRAWER_STORE] Bluetooth discovery enabled");
                } else {
                    set({ error: "Failed to enable Bluetooth discovery" });
                }
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : "Failed to enable Bluetooth discovery";
                console.error("[CASH_DRAWER_STORE] Bluetooth discovery failed:", errorMessage);
                set({
                    error: errorMessage,
                    lastError: errorMessage
                });
            }
        },

        // Stop Bluetooth discovery
        stopBluetoothDiscovery: async () => {
            if (!cashDrawerService.isAvailable()) {
                return;
            }

            try {
                await cashDrawerService.stopBluetoothDiscovery();
                console.log("[CASH_DRAWER_STORE] Bluetooth discovery stopped");
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : "Failed to stop Bluetooth discovery";
                console.error("[CASH_DRAWER_STORE] Failed to stop Bluetooth discovery:", errorMessage);
                set({
                    error: errorMessage,
                    lastError: errorMessage
                });
            }
        },

        // Auto-connect to first available drawer
        autoConnectDrawer: async () => {
            if (!cashDrawerService.isAvailable()) {
                set({ error: "Cash drawer service not available on this platform" });
                return;
            }

            try {
                set({ isDiscovering: true, isConnecting: true, error: null });

                const connectedDrawer = await cashDrawerService.discoverAndConnect();

                if (connectedDrawer) {
                    set({
                        selectedDrawer: connectedDrawer,
                        isConnected: true
                    });
                    console.log(`[CASH_DRAWER_STORE] Auto-connected to: ${connectedDrawer.deviceName}`);

                    // Get status for the connected drawer
                    await get().getDrawerStatus(connectedDrawer.deviceName);
                } else {
                    set({ error: "No compatible cash drawers found" });
                }
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : "Failed to auto-connect to drawer";
                console.error("[CASH_DRAWER_STORE] Auto-connect failed:", errorMessage);
                set({
                    error: errorMessage,
                    lastError: errorMessage
                });
            } finally {
                set({ isDiscovering: false, isConnecting: false });
            }
        },

        // Clear current error
        clearError: () => {
            set({ error: null });
        },

        // Reset store to initial state
        resetState: () => {
            set({
                availableDrawers: [],
                selectedDrawer: null,
                drawerStatus: null,
                isConnected: false,
                isDiscovering: false,
                isConnecting: false,
                error: null,
                // Keep lastError for debugging
            });
        },

        // Set error manually
        setError: (error: string) => {
            set({ error, lastError: error });
        },
    })
);

// Selector hooks for easy access
export const useCashDrawers = () => useCashDrawerStore((state) => state.availableDrawers);
export const useSelectedDrawer = () => useCashDrawerStore((state) => state.selectedDrawer);
export const useDrawerStatus = () => useCashDrawerStore((state) => state.drawerStatus);
export const useDrawerConnection = () => useCashDrawerStore((state) => ({
    isConnected: state.isConnected,
    isDiscovering: state.isDiscovering,
    isConnecting: state.isConnecting,
}));
export const useDrawerError = () => useCashDrawerStore((state) => state.error);
export const useDrawerActions = () => useCashDrawerStore((state) => ({
    discoverDrawers: state.discoverDrawers,
    selectDrawer: state.selectDrawer,
    connectToDrawer: state.connectToDrawer,
    openDrawer: state.openDrawer,
    getDrawerStatus: state.getDrawerStatus,
    enableBluetoothDiscovery: state.enableBluetoothDiscovery,
    stopBluetoothDiscovery: state.stopBluetoothDiscovery,
    autoConnectDrawer: state.autoConnectDrawer,
    clearError: state.clearError,
    resetState: state.resetState,
}));

export default useCashDrawerStore;