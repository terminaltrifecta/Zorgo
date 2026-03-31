// stripeContext.tsx
import React, { createContext, useContext, useEffect, useRef } from "react";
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

	// Don't initialize Stripe Terminal until a location is selected,
	// otherwise the token provider will fail and the SDK can get stuck.
	if (!locationId) {
		return <>{children}</>;
	}

	return (
		<StripeTerminalProvider
			tokenProvider={getConnectionToken}
			key={locationId}
		>
			<StripeInitializer locationId={locationId}>
				{children}
			</StripeInitializer>
		</StripeTerminalProvider>
	);
};

function StripeInitializer({
	children,
	locationId,
}: {
	children: React.ReactNode;
	locationId: number;
}) {
	// Dont initialize terminal on web
	if (Platform.OS === "web" || !useStripeTerminal) {
		return <>{children}</>;
	}

	const prevLocationIdRef = useRef<number | null>(null);
	const isInitializedRef = useRef(false);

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

	const state = useStripeStore((state) => state.state);
	const lastEvent = useStripeStore((state) => state.lastEvent);
	const reconnectTrigger = useStripeStore((state) => state.reconnectTrigger);

	async function initializeTerminal(isLocationChange: boolean) {
		if (!terminal) {
			// try again after half a second
			await new Promise((resolve) => setTimeout(resolve, 500));
			initializeTerminal(isLocationChange);
			return;
		}

		const logLevel = useStripeStore.getState().logLevel;
		if (logLevel <= 1) {
			console.log(`[StripeContext] Initializing terminal, locationChange=${isLocationChange}`);
		}

		// If this is a location change, reset SDK to clear cached credentials/connections
		if (isLocationChange) {
			await useStripeStore.getState().resetSDK(terminal);
		}

		await terminal.initialize();
		await useStripeStore.getState().initialize(terminal);
	}

	useEffect(() => {
		const isLocationChange = prevLocationIdRef.current !== null && prevLocationIdRef.current !== locationId;
		prevLocationIdRef.current = locationId;

		// Only initialize once per mount, or on location change
		if (!isInitializedRef.current || isLocationChange) {
			isInitializedRef.current = true;
			initializeTerminal(isLocationChange);
		}
	}, [locationId]);

	// reconnectTrigger is incremented by both onDidDisconnect (USB or BT unplug)
	// and onDidFailReaderReconnect (SDK BT auto-reconnect gave up). We watch it
	// here and schedule a fresh discoverReaders cycle after a settle delay.
	//
	// The 10-second delay serves two purposes:
	//   1. Gives the SDK time to fully clean up after the disconnect.
	//   2. Gives BLE readers time to switch from USB mode to BT advertising
	//      (typically 5–10s after USB cable is pulled).
	//
	// discoverReaders tries USB first (3s), then Bluetooth (12s), so a reader
	// that switched interfaces (USB → BT or BT → USB) is found automatically.
	useEffect(() => {
		if (reconnectTrigger === 0) return; // Skip the initial mount value.
		if (!terminal || terminal.getIsInitialized?.() !== true) return;
		const timer = setTimeout(() => {
			void useStripeStore.getState().discoverReaders(terminal);
		}, 10000);
		return () => clearTimeout(timer);
	}, [reconnectTrigger, terminal]);

	// Periodic health check — runs every 15s instead of 30s so that a USB
	// cable being replugged is detected and reconnected within 15s rather than
	// up to 30s. Also catches any case where reconnectTrigger didn't fire
	// (e.g. the terminal was initialized with an already-disconnected reader).
	useEffect(() => {
		const interval = setInterval(async () => {
			if (!terminal || terminal.getIsInitialized?.() !== true) return;

			await useStripeStore.getState().fixStaleConnections(terminal, "interval-15s");

			const { connectedReader, isConnecting, state: readerState } =
				useStripeStore.getState();
			if (!connectedReader && !isConnecting && readerState !== "discovering") {
				void useStripeStore.getState().discoverReaders(terminal);
			}
		}, 15000);

		return () => clearInterval(interval);
	}, [terminal]);

	const logLevel = useStripeStore.getState().logLevel;

	// error logging useEffect
	useEffect(() => {
		if (logLevel <= 1) {
			console.log("-------------------------------");
			console.log("EVENT CALLED: ", lastEvent);
			console.log("STATE: ", state);
			console.log("--------------------------------");
		}
	}, [state, lastEvent]);

	const paymentStatus = useStripeStore((state) => state.paymentStatus);
	useEffect(() => {
		if (logLevel <= 1) {
			console.log("-------------------------------");
			console.log("PAYMENT STATUS: ", paymentStatus);
			console.log("--------------------------------");
		}
	}, [paymentStatus]);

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