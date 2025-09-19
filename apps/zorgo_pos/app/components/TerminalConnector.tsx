import { useEffect } from "react";
import { useTerminal, useTerminalStatus } from "./TerminalProvider";
import { usePaymentStore } from "@/app/store/slices/payment";

/**
 * TerminalConnector
 *
 * This component connects the Stripe Terminal to the payment store.
 * It automatically sets the terminal instance when it becomes available.
 */
export function TerminalConnector() {
  const terminal = useTerminal();
  const { isReady, connectedReader, error } = useTerminalStatus();
  const { setTerminal, setError } = usePaymentStore();

  // Connect terminal to payment store when ready
  useEffect(() => {
    if (isReady && terminal) {
      console.log("[TERMINAL_CONNECTOR] Terminal ready, connecting to payment store");
      setTerminal(terminal);
    }
  }, [isReady, terminal, setTerminal]);

  // Propagate terminal errors to payment store
  useEffect(() => {
    if (error) {
      console.log("[TERMINAL_CONNECTOR] Terminal error:", error);
      setError(error);
    }
  }, [error, setError]);

  // Log connection status changes
  useEffect(() => {
    if (connectedReader) {
      console.log("[TERMINAL_CONNECTOR] Reader connected:", connectedReader.label);
    } else {
      console.log("[TERMINAL_CONNECTOR] No reader connected");
    }
  }, [connectedReader]);

  // This component doesn't render anything visible
  return null;
}