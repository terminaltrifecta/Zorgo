// TerminalContext.js
import React, { createContext, useContext, useEffect } from "react";
import {
	useStripeTerminal,
	StripeTerminalProvider,
} from "@stripe/stripe-terminal-react-native";
import useStripeStore from "../store/stripeStore";

// Export the terminal type for use in the store
export type TerminalInstance = ReturnType<typeof useStripeTerminal>;

// Creates context so that the terminal can be accessed from any component
const TerminalContext = createContext<TerminalInstance | null>(null);

export const StripeContext = ({ children }: { children: React.ReactNode }) => {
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

	});

	// Watch store state changes and re-run initialize to update health state
	const connectionStatus = useStripeStore(state => state.connectionStatus);
	const readersLength = useStripeStore(state => state.readers.length);
	const update = useStripeStore(state => state.update);
	const updateProgress = useStripeStore(state => state.updateProgress);
	const error = useStripeStore(state => state.error);

	useEffect(() => {
		if (terminal) {
			useStripeStore.getState().initialize(terminal);
		}
	}, [terminal, connectionStatus, readersLength, update, updateProgress, error]);

	return (
		<StripeTerminalProvider
			tokenProvider={useStripeStore.getState().getConnectionToken}
		>
			<TerminalContext.Provider value={terminal}>
				{children}
			</TerminalContext.Provider>
		</StripeTerminalProvider>
	);
};

// Hook to use terminal
export const useTerminal = () => useContext(TerminalContext);
