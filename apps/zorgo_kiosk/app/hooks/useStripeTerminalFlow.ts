import { useEffect, useState } from "react";
import { useAppDispatch } from "../redux/store";
import {
  clearStripeTerminalState,
} from "../redux/slices/salesSlice";

interface UseStripeTerminalFlowReturn {
  connectionStatus: string;
  connectToReader: (reader: any) => void;
  restartFlow: () => void;
}

/**
 * A minimal hook that encapsulates: permissions → SDK init → discovery.
 * Components just call `connectToReader` or read the exposed state.
 *
 * STRIPE IS TEMPORARILY DISABLED. THIS HOOK RETURNS MOCK DATA.
 */
export function useStripeTerminalFlow(
  selectedLocationId?: number | string
): UseStripeTerminalFlowReturn {
  const dispatch = useAppDispatch();
  const [connectionStatus, setConnectionStatus] = useState(
    "Simulated - Stripe Disabled"
  );

  useEffect(() => {
    // Still clear state on mount
    dispatch(clearStripeTerminalState());
  }, [dispatch]);

  const connectToReader = (reader: any) => {
    console.log("Stripe is disabled. connectToReader called with:", reader);
  };

  const restartFlow = () => {
    console.log("Stripe is disabled. restartFlow called.");
    dispatch(clearStripeTerminalState());
    setConnectionStatus("Simulated - Stripe Disabled");
  };

  return {
    connectionStatus,
    connectToReader,
    restartFlow,
  };
}