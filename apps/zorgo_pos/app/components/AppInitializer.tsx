import React, { useEffect, useState } from 'react';
import { useSessionStore, useAuthActions } from '@/app/store/slices/session';
import {
    runStartupSequence,
    logStartupSummary,
    StartupSummary
} from '@/app/services/startupService';
import { orderListener } from '@/app/utils/supabase/order_utils';

interface AppInitializerProps {
    children: React.ReactNode;
}

export const AppInitializer: React.FC<AppInitializerProps> = ({ children }) => {
    const [isRehydrated, setIsRehydrated] = useState(false);
    const [startupStatus, setStartupStatus] = useState<string>('Initializing...');
    const [startupSummary, setStartupSummary] = useState<StartupSummary | null>(null);
    const isInitialized = useSessionStore((state) => state.isInitialized);
    const { initializeAuth } = useAuthActions();

    useEffect(() => {
        const initializeApp = async () => {
            try {
                setStartupStatus('Rehydrating stores...');

                // Wait for Zustand persist to rehydrate
                await new Promise((resolve) => {
                    const unsubscribe = useSessionStore.persist.onFinishHydration(() => {
                        unsubscribe();
                        resolve(undefined);
                    });
                });

                setStartupStatus('Setting up authentication...');

                // Initialize authentication after rehydration
                if (!isInitialized) {
                    await initializeAuth();
                }

                // Ensure order realtime listener is activated
                void orderListener;

                setStartupStatus('Running startup checks...');

                // Run comprehensive startup sequence
                const summary = await runStartupSequence();
                setStartupSummary(summary);

                // Log results for debugging
                logStartupSummary(summary);

                // Handle startup results
                await handleStartupResults(summary);

                setStartupStatus('Ready!');
                setIsRehydrated(true);

            } catch (error) {
                console.error('App initialization failed:', error);
                setStartupStatus('Initialization failed - starting in safe mode');
                setIsRehydrated(true); // Still allow app to load
            }
        };

        initializeApp();
    }, [initializeAuth, isInitialized]);

    const handleStartupResults = async (summary: StartupSummary) => {
        // Handle session issues
        if (!summary.sessionStatus.success && summary.sessionStatus.data?.action === 're_login_required') {
            console.warn('Session refresh failed - user will need to re-login');
            // Could show a notification or redirect to login
        }

        // Handle order issues
        if (summary.orderStatus.success && summary.orderStatus.data?.action === 'pending_orders_found') {
            const pendingCount = summary.orderStatus.data.pendingOrdersCount;
            console.log(`Found ${pendingCount} pending orders from previous session`);
            // Could show a notification about pending orders
        }

        // Handle sync issues
        if (!summary.syncStatus.success && summary.syncStatus.data?.action === 'sync_failed') {
            console.warn('Server sync failed - app will work in offline mode');
            // Could show offline indicator
        }

        // Handle critical health issues
        if (!summary.healthCheck.success) {
            console.error('Health check failed:', summary.healthCheck.data);
            // Could show system status warning
        }
    };

    const getStatusMessage = () => {
        if (!isRehydrated) {
            return startupStatus;
        }

        if (startupSummary) {
            const issues = Object.values(startupSummary).filter(result => !result.success);
            if (issues.length > 0) {
                return `Ready (${issues.length} issue${issues.length > 1 ? 's' : ''} detected)`;
            }
        }

        return 'All systems ready';
    };

    const getStatusColor = () => {
        if (!isRehydrated) return '#0066cc';

        if (startupSummary) {
            const criticalIssues = Object.values(startupSummary).filter(result => !result.success);
            if (criticalIssues.length > 0) return '#ff6b35';
        }

    };

    return <>{children}</>;
};

export default AppInitializer; 