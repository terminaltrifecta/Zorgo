import { cashDrawerService } from "@/app/lib/cashDrawerService";
import { useCashDrawerStore } from "@/app/store/slices/cashDrawer";

/**
 * Initialize and auto-connect to the first available cash drawer
 * Call this on app startup or when setting up POS station
 */
export const initializeCashDrawer = async (): Promise<boolean> => {
    try {
        console.log("[CASH_DRAWER_UTILS] Initializing cash drawer...");

        if (!cashDrawerService.isAvailable()) {
            console.warn("[CASH_DRAWER_UTILS] Cash drawer service not available");
            return false;
        }

        const store = useCashDrawerStore.getState();

        // Auto-connect to the first available drawer
        await store.autoConnectDrawer();

        const isConnected = useCashDrawerStore.getState().isConnected;
        console.log(`[CASH_DRAWER_UTILS] Initialization ${isConnected ? 'successful' : 'failed'}`);

        return isConnected;
    } catch (error) {
        console.error("[CASH_DRAWER_UTILS] Initialization failed:", error);
        return false;
    }
};

/**
 * Quick function to open cash drawer - can be called from anywhere
 * Automatically handles store state and error management
 */
export const openCashDrawer = async (deviceName?: string): Promise<boolean> => {
    try {
        const store = useCashDrawerStore.getState();

        if (!store.isConnected && !deviceName) {
            // Try to auto-connect first
            await store.autoConnectDrawer();
        }

        await store.openDrawer(deviceName);

        // Check if there was an error
        const error = useCashDrawerStore.getState().error;
        if (error) {
            console.error("[CASH_DRAWER_UTILS] Failed to open drawer:", error);
            return false;
        }

        return true;
    } catch (error) {
        console.error("[CASH_DRAWER_UTILS] Error opening cash drawer:", error);
        return false;
    }
};

/**
 * Get the current status of connected cash drawer
 */
export const getCashDrawerStatus = () => {
    const store = useCashDrawerStore.getState();
    return {
        isConnected: store.isConnected,
        selectedDrawer: store.selectedDrawer,
        status: store.drawerStatus,
        error: store.error,
        isDiscovering: store.isDiscovering,
        isConnecting: store.isConnecting,
    };
};

/**
 * Retry connection to cash drawer with exponential backoff
 */
export const retryCashDrawerConnection = async (maxRetries: number = 3): Promise<boolean> => {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            console.log(`[CASH_DRAWER_UTILS] Connection attempt ${attempt}/${maxRetries}`);

            const store = useCashDrawerStore.getState();
            await store.autoConnectDrawer();

            if (store.isConnected) {
                console.log("[CASH_DRAWER_UTILS] Retry successful");
                return true;
            }

            // Exponential backoff: 1s, 2s, 4s
            if (attempt < maxRetries) {
                const delay = Math.pow(2, attempt - 1) * 1000;
                console.log(`[CASH_DRAWER_UTILS] Waiting ${delay}ms before retry...`);
                await new Promise(resolve => setTimeout(resolve, delay));
            }
        } catch (error) {
            console.error(`[CASH_DRAWER_UTILS] Retry attempt ${attempt} failed:`, error);
        }
    }

    console.error("[CASH_DRAWER_UTILS] All retry attempts failed");
    return false;
};

/**
 * Check if cash drawer is ready for use
 */
export const isCashDrawerReady = (): boolean => {
    const status = getCashDrawerStatus();
    return status.isConnected &&
           status.selectedDrawer !== null &&
           status.status?.status === 'ready' &&
           !status.error;
};

/**
 * Format cash drawer device information for display
 */
export const formatDrawerInfo = (drawer: any) => {
    if (!drawer) return "No drawer selected";

    if (drawer.connectionType === 'USB') {
        return `${drawer.deviceName || 'USB Drawer'} (${drawer.connectionType})`;
    } else if (drawer.connectionType === 'Bluetooth') {
        return `${drawer.deviceName || 'Bluetooth Drawer'} (${drawer.connectionType})`;
    }

    return drawer.deviceName || 'Unknown Drawer';
};

/**
 * Get user-friendly error messages
 */
export const getCashDrawerErrorMessage = (error: string | null): string | null => {
    if (!error) return null;

    // Map technical errors to user-friendly messages
    const errorMap: Record<string, string> = {
        'PERMISSION_DENIED': 'Please grant USB permission for the cash drawer',
        'DEVICE_NOT_FOUND': 'Cash drawer not found. Please check connection.',
        'NOT_PAIRED': 'Bluetooth cash drawer not paired. Please pair the device.',
        'BLUETOOTH_DISABLED': 'Please enable Bluetooth to connect to wireless cash drawer',
        'DISCOVERY_ERROR': 'Failed to discover cash drawers. Please check connections.',
        'OPEN_ERROR': 'Failed to open cash drawer. Please check the device.',
        'Cash drawer service not available on this platform': 'Cash drawer not supported on this device',
    };

    // Check for exact matches first
    if (errorMap[error]) {
        return errorMap[error];
    }

    // Check for partial matches
    for (const [key, message] of Object.entries(errorMap)) {
        if (error.includes(key)) {
            return message;
        }
    }

    // Return original error if no mapping found
    return error;
};

/**
 * Validate cash drawer configuration
 */
export const validateCashDrawerSetup = (): { isValid: boolean; issues: string[] } => {
    const issues: string[] = [];

    if (!cashDrawerService.isAvailable()) {
        issues.push("Cash drawer service not available");
    }

    const status = getCashDrawerStatus();

    if (!status.isConnected) {
        issues.push("No cash drawer connected");
    }

    if (!status.selectedDrawer) {
        issues.push("No cash drawer selected");
    }

    if (status.error) {
        issues.push(`Error: ${getCashDrawerErrorMessage(status.error)}`);
    }

    return {
        isValid: issues.length === 0,
        issues
    };
};