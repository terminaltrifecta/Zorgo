import React, { createContext, useContext, useEffect, useState } from "react";
import { useStripeTerminal } from "@stripe/stripe-terminal-react-native";
import { usePaymentStore, tokenProvider } from "../stores/usePaymentStore";
import type { Reader } from "@stripe/stripe-terminal-react-native";

/**
 * Terminal Context for POS
 * 
 * This context provides the actual terminal instance to POS components.
 * We use Context instead of Zustand because the terminal object
 * contains native module references that can't be properly serialized
 * in a state store.
 */

interface TerminalContextType {
  terminal: ReturnType<typeof useStripeTerminal> | null;
  isReady: boolean;
}

const TerminalContext = createContext<TerminalContextType>({
  terminal: null,
  isReady: false,
});

export function TerminalProvider({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = useState(false);
  const {
    setDiscoveredReaders,
    flowStage,
    markSDKInitialized,
    setError,
    setConnectedReader,
  } = usePaymentStore();

  // Get terminal instance - this stays in React land, not in Zustand
  const terminal = useStripeTerminal({
    onUpdateDiscoveredReaders: (readers: Reader.Type[]) => {
      console.log(`[POS_TERMINAL_PROVIDER] ${readers.length} readers discovered`);
      setDiscoveredReaders(readers);
      
      // Auto-connect logic handled in payment flow
      if (flowStage === "discovering_readers" && readers.length > 0) {
        console.log("[POS_TERMINAL_PROVIDER] Reader available for connection");
      }
    },
    onDidChangeConnectionStatus: (status: Reader.ConnectionStatus) => {
      console.log("[POS_TERMINAL_PROVIDER] Connection status changed:", status);
      
      // Update connected reader state based on status
      if (status === "not_connected") {
        setConnectedReader(null);
      }
    },
    onDidChangeOfflineStatus: (status: any) => {
      console.log("[POS_TERMINAL_PROVIDER] Offline status changed:", status);
    },
  });

  // Initialize SDK with token provider when provider mounts
  useEffect(() => {
    const initializeSDK = async () => {
      if (!terminal || terminal.isInitialized) {
        if (terminal?.isInitialized) {
          console.log("[POS_TERMINAL_PROVIDER] SDK already initialized");
          setIsReady(true);
          markSDKInitialized();
        }
        return;
      }

      try {
        console.log("[POS_TERMINAL_PROVIDER] Initializing SDK...");
        
        const result = await terminal.initialize({
          tokenProvider,
        });
        
        if (result.error) {
          throw new Error(result.error.message);
        }

        console.log("[POS_TERMINAL_PROVIDER] SDK initialized successfully");
        
        // Wait for SDK to settle
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        setIsReady(true);
        markSDKInitialized();
        console.log("[POS_TERMINAL_PROVIDER] Terminal ready for POS use");
        
      } catch (error: any) {
        console.error("[POS_TERMINAL_PROVIDER] SDK initialization failed:", error);
        setError(`Terminal initialization failed: ${error.message}`);
        setIsReady(false);
      }
    };

    initializeSDK();
  }, [terminal?.isInitialized, markSDKInitialized, setError]);

  return (
    <TerminalContext.Provider value={{ terminal, isReady }}>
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

// Custom hook to check if terminal is ready
export function useTerminalReady() {
  const context = useContext(TerminalContext);
  return context?.isReady ?? false;
}