import { useEffect, useState, useRef } from "react";
import { Platform } from "react-native";
import { useAppDispatch, useAppSelector } from "../redux/store";
import {
  requestBluetoothPermissions,
  initializeSDK,
  discoverReaders,
  connectToReader as connectToReaderThunk,
  clearStripeTerminalState,
  selectSdkInitialized,
  selectConnectedReader,
  selectConnectionError,
} from "../redux/slices/salesSlice";

// Lazy import to avoid crashing web
let useStripeTerminalHook: any = () => ({
  initialize: async () => ({ error: null }),
  discoverReaders: async () => ({ error: null }),
  cancelDiscovering: async () => ({ error: null }),
  connectReader: async () => ({ reader: null, error: null }),
  connectedReader: null,
});

if (Platform.OS !== "web") {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const stripeTerminal = require("@stripe/stripe-terminal-react-native");
  useStripeTerminalHook = stripeTerminal.useStripeTerminal;
}

interface UseStripeTerminalFlowReturn {
  sdkInitialized: boolean;
  connectedReader: any | null;
  connectionError: string | null;
  connectionStatus: string;
  discoveredReaders: any[];
  connectToReader: (reader: any) => void;
  restartFlow: () => void;
}

/**
 * A minimal hook that encapsulates: permissions → SDK init → discovery.
 * Components just call `connectToReader` or read the exposed state.
 */
export function useStripeTerminalFlow(
  selectedLocationId?: number | string
): UseStripeTerminalFlowReturn {
  const dispatch = useAppDispatch();
  const sdkInitialized = useAppSelector(selectSdkInitialized);
  const connectedReader = useAppSelector(selectConnectedReader);
  const connectionError = useAppSelector(selectConnectionError);

  const [connectionStatus, setConnectionStatus] = useState(
    Platform.OS === "web" ? "Web - no reader needed" : "Initializing"
  );
  const [discoveredReaders, setDiscoveredReaders] = useState<any[]>([]);
  const hasAttemptedInit = useRef(false);
  const autoConnecting = useRef(false);

  const {
    initialize,
    discoverReaders: sdkDiscoverReaders,
    cancelDiscovering: sdkCancelDiscovering,
    connectReader: sdkConnectReader,
  } = useStripeTerminalHook({
    onUpdateDiscoveredReaders: (readers: any[]) => {
      setDiscoveredReaders(readers || []);

      // Auto-connect to the first reader if we have exactly one and none yet connected
      if (
        Platform.OS !== "web" &&
        readers &&
        readers.length > 0 &&
        !connectedReader &&
        !autoConnecting.current
      ) {
        autoConnecting.current = true;
        setConnectionStatus("Connecting…");
        connectToReader(readers[0]);
      }
    },
    onDidChangeConnectionStatus: (status: any) => {
      if (status?.status === "not_connected" && connectedReader) {
        // Let redux slice clear on its own; nothing to do here for now
      }
    },
  });

  /* --- RESET STRIPE TERMINAL STATE ON FIRST LOAD OF HOOK --- */
  const hasReset = useRef(false);
  useEffect(() => {
    if (!hasReset.current) {
      dispatch(clearStripeTerminalState());
      hasReset.current = true;
    }
  }, [dispatch]);

  /* --- INITIALISE SDK ONCE --- */
  useEffect(() => {
    if (Platform.OS === "web") return;
    if (hasAttemptedInit.current || sdkInitialized) return;

    hasAttemptedInit.current = true;

    (async () => {
      setConnectionStatus("Requesting permissions…");
      const perms: boolean = await dispatch(
        requestBluetoothPermissions()
      ).unwrap();
      if (!perms) {
        setConnectionStatus("Permissions denied");
        return;
      }
      setConnectionStatus("Initialising SDK…");
      await dispatch(initializeSDK(initialize)).unwrap();
    })();
  }, [dispatch, initialize, sdkInitialized]);

  /* --- DISCOVER READERS ONCE SDK READY --- */
  const hasAttemptedDiscovery = useRef(false);
  useEffect(() => {
    if (Platform.OS === "web") return;
    if (!sdkInitialized || hasAttemptedDiscovery.current || connectedReader)
      return;
    hasAttemptedDiscovery.current = true;

    setConnectionStatus("Discovering readers…");
    dispatch(
      discoverReaders({
        discoverReaders: sdkDiscoverReaders,
        cancelDiscovering: sdkCancelDiscovering,
        discoveryConfig: { discoveryMethod: "bluetoothScan", simulated: true },
      })
    );

    // Stop discovery after 7s automatically.
    setTimeout(() => {
      sdkCancelDiscovering();
      if (discoveredReaders.length === 0) {
        setConnectionStatus("No readers found");
      } else {
        setConnectionStatus("Discovery complete");
      }
    }, 7000);
  }, [sdkInitialized, dispatch]);

  /* --- CONNECT QUICK HELPER --- */
  const connectToReader = (reader: any) => {
    if (Platform.OS === "web" || !reader) return;
    const locationId = reader.simulated
      ? "tml_GDvTkABtlNi9XW"
      : String(selectedLocationId || "");

    setConnectionStatus("Connecting…");
    dispatch(
      connectToReaderThunk({
        connectReader: sdkConnectReader,
        connectionConfig: {
          reader,
          locationId,
          autoReconnectOnUnexpectedDisconnect: true,
        },
        scanMode: "bluetoothScan",
      })
    ).then((result: any) => {
      autoConnecting.current = false;
      if (result?.payload?.reader) {
        setConnectionStatus("Proceed on Terminal");
      } else {
        setConnectionStatus("Error");
      }
    });
  };

  /* --- RESTART FLOW --- */
  const restartFlow = () => {
    dispatch(clearStripeTerminalState());
    hasAttemptedInit.current = false;
    hasAttemptedDiscovery.current = false;
    autoConnecting.current = false;
    setConnectionStatus("Initializing");
  };

  return {
    sdkInitialized,
    connectedReader,
    connectionError,
    connectionStatus,
    discoveredReaders,
    connectToReader,
    restartFlow,
  };
}
