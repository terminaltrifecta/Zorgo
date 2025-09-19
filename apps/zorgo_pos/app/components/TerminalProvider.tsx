import React, { createContext, useContext, useEffect, useState } from "react";
import { useStripeTerminal } from "@stripe/stripe-terminal-react-native";
import type { Reader } from "@stripe/stripe-terminal-react-native";
import { getConnectionToken } from "@/app/lib/terminalService";

/**
 * Terminal Context
 *
 * This context provides the actual terminal instance to components.
 * We use Context instead of Zustand because the terminal object
 * contains native module references that can't be properly serialized
 * in a state store.
 */

interface TerminalContextType {
  terminal: ReturnType<typeof useStripeTerminal> | null;
  isReady: boolean;
  discoveredReaders: Reader.Type[];
  connectedReader: Reader.Type | null;
  isDiscovering: boolean;
  isConnecting: boolean;
  error: string | null;
}

const TerminalContext = createContext<TerminalContextType>({
  terminal: null,
  isReady: false,
  discoveredReaders: [],
  connectedReader: null,
  isDiscovering: false,
  isConnecting: false,
  error: null,
});

export function TerminalProvider({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = useState(false);
  const [discoveredReaders, setDiscoveredReaders] = useState<Reader.Type[]>([]);
  const [connectedReader, setConnectedReader] = useState<Reader.Type | null>(null);
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Get terminal instance - this stays in React land, not in Zustand
  const terminal = useStripeTerminal({
    onFetchConnectionToken: async () => {
      try {
        const token = await getConnectionToken();
        console.log("[TERMINAL_PROVIDER] Connection token fetched");
        return token;
      } catch (error: any) {
        console.error("[TERMINAL_PROVIDER] Failed to fetch connection token:", error);
        throw error;
      }
    },
    onUpdateDiscoveredReaders: (readers: Reader.Type[]) => {
      console.log(`[TERMINAL_PROVIDER] ${readers.length} readers discovered`);
      setDiscoveredReaders(readers);
      setIsDiscovering(false);

      // Auto-connect to first reader if we find one
      if (readers.length > 0 && !connectedReader && !isConnecting) {
        console.log("[TERMINAL_PROVIDER] Auto-connecting to first reader");
        connectToFirstReader(readers);
      }
    },
    onDidChangeConnectionStatus: (status: Reader.ConnectionStatus) => {
      console.log("[TERMINAL_PROVIDER] Connection status changed:", status);
      if (status === "connected") {
        setIsConnecting(false);
        setError(null);
      } else if (status === "not_connected") {
        setConnectedReader(null);
        setIsConnecting(false);
      }
    },
    onDidChangeOfflineStatus: (status: any) => {
      console.log("[TERMINAL_PROVIDER] Offline status changed:", status);
    },
  });

  // Initialize SDK once when provider mounts
  useEffect(() => {
    const initializeSDK = async () => {
      if (!terminal || terminal.isInitialized) {
        if (terminal?.isInitialized) {
          console.log("[TERMINAL_PROVIDER] SDK already initialized");
          setIsReady(true);
          startReaderDiscovery();
        }
        return;
      }

      try {
        console.log("[TERMINAL_PROVIDER] Initializing SDK...");
        const result = await terminal.initialize();

        if (result.error) {
          throw new Error(result.error.message);
        }

        console.log("[TERMINAL_PROVIDER] SDK initialized successfully");

        // Wait for SDK to settle
        await new Promise(resolve => setTimeout(resolve, 1000));

        setIsReady(true);
        setError(null);
        console.log("[TERMINAL_PROVIDER] Terminal ready for use");

        // Start discovering readers
        await startReaderDiscovery();

      } catch (error: any) {
        console.error("[TERMINAL_PROVIDER] SDK initialization failed:", error);
        setError(`Terminal initialization failed: ${error.message}`);
        setIsReady(false);
      }
    };

    initializeSDK();
  }, [terminal?.isInitialized]);

  const startReaderDiscovery = async () => {
    if (!terminal || !terminal.isInitialized || isDiscovering) return;

    try {
      console.log("[TERMINAL_PROVIDER] Starting reader discovery...");
      setIsDiscovering(true);
      setError(null);

      const result = await terminal.discoverReaders({
        discoveryMethod: "bluetoothScan",
        simulated: __DEV__, // Use simulated readers in development
      });

      if (result.error) {
        throw new Error(result.error.message);
      }

      console.log("[TERMINAL_PROVIDER] Reader discovery started successfully");
    } catch (error: any) {
      console.error("[TERMINAL_PROVIDER] Reader discovery failed:", error);
      setError(`Reader discovery failed: ${error.message}`);
      setIsDiscovering(false);
    }
  };

  const connectToFirstReader = async (readers: Reader.Type[]) => {
    if (!terminal || !readers.length || isConnecting) return;

    try {
      setIsConnecting(true);
      setError(null);
      console.log("[TERMINAL_PROVIDER] Connecting to reader:", readers[0].label);

      const result = await terminal.connectReader(
        {
          reader: readers[0],
          locationId: "1", // This should come from your location config
          autoReconnectOnUnexpectedDisconnect: false,
        },
        "bluetoothScan"
      );

      if (result.error) {
        throw new Error(result.error.message);
      }

      setConnectedReader(result.reader);
      console.log("[TERMINAL_PROVIDER] Successfully connected to reader");
    } catch (error: any) {
      console.error("[TERMINAL_PROVIDER] Reader connection failed:", error);
      setError(`Reader connection failed: ${error.message}`);
      setIsConnecting(false);
    }
  };

  const retryConnection = async () => {
    setError(null);
    if (discoveredReaders.length > 0) {
      await connectToFirstReader(discoveredReaders);
    } else {
      await startReaderDiscovery();
    }
  };

  return (
    <TerminalContext.Provider value={{
      terminal,
      isReady,
      discoveredReaders,
      connectedReader,
      isDiscovering,
      isConnecting,
      error,
    }}>
      {children}
    </TerminalContext.Provider>
  );
}

// Custom hook to use terminal
export function useTerminal() {
  const context = useContext(TerminalContext);

  if (!context) {
    throw new Error("useTerminal must be used within TerminalProvider");
  }

  if (!context.terminal) {
    throw new Error("Terminal not initialized");
  }

  return context.terminal;
}

// Custom hook to get terminal status
export function useTerminalStatus() {
  const context = useContext(TerminalContext);

  if (!context) {
    throw new Error("useTerminalStatus must be used within TerminalProvider");
  }

  return {
    isReady: context.isReady,
    discoveredReaders: context.discoveredReaders,
    connectedReader: context.connectedReader,
    isDiscovering: context.isDiscovering,
    isConnecting: context.isConnecting,
    error: context.error,
  };
}