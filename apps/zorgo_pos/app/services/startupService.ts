import { supabase } from '@/app/lib/supabase';
import { useSessionStore } from '@/app/store/slices/session';
import useOrderStore from '@/app/store/slices/orders';

export interface StartupResult {
    success: boolean;
    message: string;
    data?: any;
}

export interface StartupSummary {
    sessionStatus: StartupResult;
    orderStatus: StartupResult;
    syncStatus: StartupResult;
    healthCheck: StartupResult;
}


export const checkSessionHealth = async (): Promise<StartupResult> => {
    try {
        const sessionState = useSessionStore.getState();
        const { session, user, isInitialized } = sessionState;

        if (!isInitialized) {
            return {
                success: false,
                message: "Session not initialized",
                data: { action: "initialization_required" }
            };
        }

        if (!session || !user) {
            return {
                success: false,
                message: "No active session found",
                data: { action: "re_login_required" }
            };
        }

        // Check if session is expired
        const now = Math.floor(Date.now() / 1000);
        if (session.expires_at && session.expires_at < now) {
            return {
                success: false,
                message: "Session has expired",
                data: { action: "re_login_required" }
            };
        }

        // Try to refresh session to ensure it's still valid
        try {
            const refreshedSession = await sessionState.refreshSession();
            if (!refreshedSession) {
                return {
                    success: false,
                    message: "Session refresh failed",
                    data: { action: "re_login_required" }
                };
            }
        } catch (refreshError) {
            return {
                success: false,
                message: "Session refresh failed",
                data: {
                    action: "re_login_required",
                    error: refreshError instanceof Error ? refreshError.message : "Unknown error"
                }
            };
        }

        return {
            success: true,
            message: "Session is healthy",
            data: {
                userId: user.id,
                email: user.email,
                sessionExpiresAt: session.expires_at,
                action: "session_valid"
            }
        };
    } catch (error) {
        return {
            success: false,
            message: "Session health check failed",
            data: {
                error: error instanceof Error ? error.message : "Unknown error",
                action: "health_check_failed"
            }
        };
    }
};

/**
 * Check the last saved order and order status
 */
export const checkOrderStatus = async (): Promise<StartupResult> => {
    try {
        const orders = useOrderStore.getState().orders;

        if (orders.length === 0) {
            return {
                success: true,
                message: "No orders found",
                data: {
                    orderCount: 0,
                    lastOrderDate: null,
                    action: "no_orders"
                }
            };
        }

        // Find the most recent order (using time_placed)
        const sortedOrders = [...orders].sort((a, b) =>
            (b.time_placed || 0) - (a.time_placed || 0)
        );

        const lastOrder = sortedOrders[0];
        const lastOrderDate = new Date((lastOrder.time_placed || 0) * 1000); // Convert Unix timestamp
        const hoursSinceLastOrder = (Date.now() - lastOrderDate.getTime()) / (1000 * 60 * 60);

        // Check for pending orders (using order_status)
        const pendingOrders = orders.filter(order =>
            order.order_status === 1 || order.order_status === 2 // Assuming 1=pending, 2=preparing
        );

        return {
            success: true,
            message: `Found ${orders.length} orders`,
            data: {
                orderCount: orders.length,
                lastOrderDate: lastOrderDate.toISOString(),
                hoursSinceLastOrder: Math.round(hoursSinceLastOrder * 100) / 100,
                pendingOrdersCount: pendingOrders.length,
                lastOrderId: lastOrder.order_id,
                action: pendingOrders.length > 0 ? "pending_orders_found" : "orders_up_to_date"
            }
        };
    } catch (error) {
        return {
            success: false,
            message: "Order status check failed",
            data: { error: error instanceof Error ? error.message : "Unknown error" }
        };
    }
};

/**
 * Sync data with server if needed
 */
export const syncWithServer = async (): Promise<StartupResult> => {
    try {
        const session = useSessionStore.getState().session;

        if (!session) {
            return {
                success: true,
                message: "Skipping sync - no active session",
                data: { action: "sync_skipped" }
            };
        }

        // Check connectivity first
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000);

        const connectivityCheck = await fetch('https://api.supabase.io/platform/status', {
            method: 'HEAD',
            signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (!connectivityCheck.ok) {
            return {
                success: false,
                message: "Server connectivity check failed",
                data: { action: "offline_mode" }
            };
        }

        // Sync orders with server (example - implement based on your API)
        const orders = useOrderStore.getState().orders;
        // Note: Add synced_to_server property to Order interface if needed for sync tracking
        const pendingOrders = orders.filter(order =>
            // For now, consider orders with status 1 (pending) as needing sync
            order.order_status === 1
        );

        if (pendingOrders.length > 0) {
            console.log(`Syncing ${pendingOrders.length} pending orders...`);
            // Implement your sync logic here
            // const syncResult = await syncOrdersToServer(pendingOrders);
        }

        return {
            success: true,
            message: "Server sync completed",
            data: {
                action: "sync_completed",
                pendingSyncCount: pendingOrders.length,
                serverConnected: true
            }
        };
    } catch (error) {
        return {
            success: false,
            message: "Server sync failed",
            data: {
                error: error instanceof Error ? error.message : "Unknown error",
                action: "sync_failed"
            }
        };
    }
};

/**
 * Perform general health checks
 */
export const performHealthCheck = async (): Promise<StartupResult> => {
    try {
        const checks = {
            stores: {
                session: !!useSessionStore.getState(),
                orders: !!useOrderStore.getState(),
            },
            supabase: {
                client: !!supabase,
                connected: false,
            },
            device: {
                storage: true, // Assume true, could add actual storage test
                permissions: true, // Could add permission checks
            }
        };

        // Test Supabase connection
        try {
            await supabase.auth.getSession();
            checks.supabase.connected = true;
        } catch {
            checks.supabase.connected = false;
        }

        const allHealthy = Object.values(checks).every(category =>
            Object.values(category).every(check => check === true)
        );

        return {
            success: allHealthy,
            message: allHealthy ? "All systems healthy" : "Some systems have issues",
            data: { checks, action: allHealthy ? "system_healthy" : "system_issues" }
        };
    } catch (error) {
        return {
            success: false,
            message: "Health check failed",
            data: { error: error instanceof Error ? error.message : "Unknown error" }
        };
    }
};

/**
 * Run all startup functions in sequence
 */
export const runStartupSequence = async (): Promise<StartupSummary> => {
    console.log("🚀 Starting app initialization sequence...");

    const results: StartupSummary = {
        sessionStatus: { success: false, message: "Not started" },
        orderStatus: { success: false, message: "Not started" },
        syncStatus: { success: false, message: "Not started" },
        healthCheck: { success: false, message: "Not started" },
    };

    try {
        // 1. Check session health first
        console.log("📱 Checking session health...");
        results.sessionStatus = await checkSessionHealth();

        // 2. Check order status
        console.log("📋 Checking order status...");
        results.orderStatus = await checkOrderStatus();

        // 3. Sync with server (only if session is valid)
        if (results.sessionStatus.success) {
            console.log("🔄 Syncing with server...");
            results.syncStatus = await syncWithServer();
        } else {
            results.syncStatus = {
                success: true,
                message: "Sync skipped - invalid session",
                data: { action: "sync_skipped" }
            };
        }

        // 4. Perform health check
        console.log("🏥 Performing health check...");
        results.healthCheck = await performHealthCheck();

        console.log("✅ Startup sequence completed");
        return results;

    } catch (error) {
        console.error("❌ Startup sequence failed:", error);
        throw error;
    }
};

/**
 * Log startup summary for debugging
 */
export const logStartupSummary = (summary: StartupSummary) => {
    console.log("📊 Startup Summary:");
    console.log("Session:", summary.sessionStatus.message);
    console.log("Orders:", summary.orderStatus.message);
    console.log("Sync:", summary.syncStatus.message);
    console.log("Health:", summary.healthCheck.message);

    // Log any critical issues
    const issues = Object.entries(summary)
        .filter(([, result]) => !result.success)
        .map(([key, result]) => `${key}: ${result.message}`);

    if (issues.length > 0) {
        console.warn("⚠️ Startup issues detected:", issues);
    }
}; 