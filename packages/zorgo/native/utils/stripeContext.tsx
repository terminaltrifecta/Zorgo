// stripeContext.tsx
import React, { createContext, useContext, useEffect, useRef } from "react";
import { Platform } from "react-native";
import useStripeStore from "../store/StripeStore";
import { useLocationStore } from "../../universal/store/LocationStore";
import useDeviceStore from "../../universal/store/DeviceStore";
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
	const deviceStatus = useDeviceStore((state) => state.status);

	// Don't initialize Stripe Terminal until a location is selected AND the device
	// is authenticated — otherwise getConnectionToken fires with a null token and
	// the gateway returns 401 silently (no auth header = no gateway log).
	if (!locationId || deviceStatus !== "authenticated") {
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
		onDidStartReaderReconnect:
			useStripeStore.getState().onDidStartReaderReconnect,
		onDidSucceedReaderReconnect:
			useStripeStore.getState().onDidSucceedReaderReconnect,

		onDidFailReaderReconnect:
			useStripeStore.getState().onDidFailReaderReconnect
	});

	const state = useStripeStore((state) => state.state);
	const lastEvent = useStripeStore((state) => state.lastEvent);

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

	// Periodic safety net for any case the store-level recovery loop misses
	// (for example, the SDK booted with stale state before callbacks were wired).
	useEffect(() => {
		const interval = setInterval(async () => {
			if (!terminal || terminal.getIsInitialized?.() !== true) return;

			await useStripeStore.getState().fixStaleConnections(terminal, "interval-15s");

			const {
				connectedReader,
				isConnecting,
				state: readerState,
				nextAutomaticDiscoveryAt,
			} =
				useStripeStore.getState();
			if (
				nextAutomaticDiscoveryAt != null &&
				Date.now() < nextAutomaticDiscoveryAt
			) {
				return;
			}
			if (!connectedReader && !isConnecting && readerState !== "discovering") {
				void useStripeStore
					.getState()
					.discoverReaders(terminal, { source: "stripe_context_interval" });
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
