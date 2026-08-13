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
			// TEMPORARY (reader replug diagnosis) — remove once the USB recovery bug is fixed.
			logLevel="verbose"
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

		// The SDK's auto-reconnect is off (see connectToReader), so a disconnect is a
		// disconnect — there is no reconnect sequence to observe.
		onDidDisconnect: useStripeStore.getState().onDidDisconnect,
	});

	async function initializeTerminal() {
		if (!terminal) {
			// try again after half a second
			await new Promise((resolve) => setTimeout(resolve, 500));
			initializeTerminal();
			return;
		}

		await terminal.initialize();
		await useStripeStore.getState().initialize(terminal);
	}

	/*
	The one place reader state crosses from the SDK into the store, in one direction.

	StripeTerminalProvider already maintains connectedReader/discoveredReaders and updates them
	on connect, disconnect, reconnect, and — importantly — on initialize(), which returns a
	reader the native SDK was still holding across a JS restart. Mirroring that is strictly
	better than asking getConnectedReader(), which lags a USB detach and will report a reader
	that is physically gone.

	Everything outside React (the recovery loop, posHealthChecks, payment) reads the store, so
	the store must hold it — but it must never write it, or the two copies can disagree.
	*/
	useEffect(() => {
		useStripeStore.setState({
			connectedReader: terminal?.connectedReader ?? null,
			readers: terminal?.discoveredReaders ?? [],
		});
		// discoverReaders() only resolves once the scan is over; discovered readers arrive here.
		// So this is also where "a reader showed up" becomes actionable.
		useStripeStore.getState().autoConnect(terminal);
	}, [terminal?.connectedReader, terminal?.discoveredReaders]);

	useEffect(() => {
		const isLocationChange =
			prevLocationIdRef.current !== null && prevLocationIdRef.current !== locationId;
		prevLocationIdRef.current = locationId;

		// Only initialize once per mount, or on location change. A location change also
		// remounts the whole provider (key={locationId}), so the SDK starts clean.
		if (!isInitializedRef.current || isLocationChange) {
			isInitializedRef.current = true;
			initializeTerminal();
		}
		return () => useStripeStore.getState().cleanup();
	}, [locationId]);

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
