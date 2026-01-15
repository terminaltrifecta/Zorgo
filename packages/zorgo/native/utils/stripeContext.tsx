// stripeContext.tsx
import React, { createContext, useContext, useEffect } from "react";
import { Platform } from "react-native";
import useStripeStore from "../store/StripeStore";
import { useLocationStore } from "../../universal/store/LocationStore";
import {
	useStripeTerminal,
	StripeTerminalProvider,
} from "@stripe/stripe-terminal-react-native";

export type TerminalInstance = ReturnType<typeof useStripeTerminal>;

// Creates context so that the terminal can be accessed from any component
const TerminalContext = createContext<TerminalInstance | null>(null);
const getConnectionToken = useStripeStore.getState().getConnectionToken;

export const StripeContext = ({ children }: { children: React.ReactNode }) => {
	// On web, just return children without Stripe Terminal provider
	if (Platform.OS === "web") {
		return <>{children}</>;
	}

	const locationId = useLocationStore(
		(state) => state.selectedLocation?.location_id
	);

	return (
		<StripeTerminalProvider tokenProvider={getConnectionToken}>
			<StripeInitializer>{children}</StripeInitializer>
		</StripeTerminalProvider>
	);
};

function StripeInitializer({ children }: { children: React.ReactNode }) {
	// Dont initialize terminal on web
	if (Platform.OS === "web" || !useStripeTerminal) {
		return <>{children}</>;
	}

	// OBEDIENT stripe terminal object that follows the rules of hooks + sdk
	const terminal = useStripeTerminal({
		// Add callbacks as needed
		onUpdateDiscoveredReaders:
			useStripeStore.getState().onUpdateDiscoveredReaders,
		onDidChangeConnectionStatus:
			useStripeStore.getState().onChangeConnectionStatus,
		onDidReportAvailableUpdate(update) {
			useStripeStore.getState().onAvailableUpdate(update);
		},

		// updates
		onDidReportReaderSoftwareUpdateProgress: (progress) => {
			useStripeStore.getState().onUpdateProgress(progress);
		},
		onDidFinishInstallingUpdate: ({ error }) => {
			useStripeStore.getState().onDidFinishInstallingUpdate(error);
		},
		onDidStartInstallingUpdate: (update) => {
			useStripeStore.getState().onDidStartInstallingUpdate(update);
		},

		// disconnect/reconnect callbacks
		onDidDisconnect: useStripeStore.getState().onDidDisconnect,

		onDidFailReaderReconnect:
			useStripeStore.getState().onDidFailReaderReconnect
	});

	// Watch store state changes and re-run initialize to update health state
	const connectionStatus = useStripeStore((state) => state.connectionStatus);
	const readersLength = useStripeStore((state) => state.readers.length);
	const updateRequired = useStripeStore((state) => state.updateRequired);
	const updateProgress = useStripeStore((state) => state.updateProgress);

	const state = useStripeStore((state) => state.state);
	const lastEvent = useStripeStore((state) => state.lastEvent);

	async function initializeTerminal() {
		if (terminal) {
			await terminal.initialize();
			useStripeStore.getState().initialize(terminal);
		} else {
			// try again after half a second
			await new Promise((resolve) => setTimeout(resolve, 500));
			initializeTerminal();
		}
	}

	useEffect(() => {
		initializeTerminal();
	}, []);

	// Periodic health check to detect and recover from stale connections
	useEffect(() => {
		const interval = setInterval(() => {
			if (terminal) {
				useStripeStore.getState().fixStaleConnections(terminal);
			}
		}, 30000); // Every 30 seconds

		return () => clearInterval(interval);
	}, [terminal]);

	// error logging useEffect
	useEffect(() => {
		const logLevel = useStripeStore.getState().logLevel;
		if (logLevel <= 1) {
			console.log("-------------------------------");
			console.log("EVENT CALLED: ", lastEvent);
			console.log("STATE: ", state);
			console.log("--------------------------------");
		}
	}, [state, lastEvent]);

	return (
		<TerminalContext.Provider value={terminal}>
			{children}
		</TerminalContext.Provider>
	);
}

// Hook to use terminal
export const useTerminal = () => {
	const terminal = useContext(TerminalContext);
	// On web, return null since terminal doesn't exist
	if (Platform.OS === "web" || !terminal) {
		return null;
	}
	return terminal;
};
