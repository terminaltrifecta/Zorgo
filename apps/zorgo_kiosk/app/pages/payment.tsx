import React, { useEffect, useRef } from "react";
import { View, Text, TouchableOpacity, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useOrderStore } from "../store/useOrderStore";
import { usePaymentStore } from "../store/usePaymentStore";
import { useAppStore } from "../store/useAppStore";
import { formatCurrency, formatQuantity } from "../lib/utils/formatters";
import {
  useTerminal,
  useTerminalReady,
} from "../components/TerminalInitializer";
import { Reader } from "@stripe/stripe-terminal-react-native";

const PAYMENT_INTENT_URL = "http://localhost:4000/create-payment-intent";

/**
 * Payment Screen
 *
 * Uses the terminal instance from context (not from Zustand)
 * to avoid native bridge issues with stored references.
 */
function PaymentScreen() {
  const router = useRouter();
  const terminal = useTerminal(); // Get terminal from context, not store
  const isTerminalReady = useTerminalReady();
  const hasStartedFlow = useRef(false);

  const { order, getFinalTotal, syncWithAppStore } = useOrderStore();
  const { checkPaymentPermissionsStatus, requestPaymentPermissionsIfNeeded } =
    useAppStore();
  const orderTotal = getFinalTotal();

  // Get state from store (but not terminal instance)
  const {
    isSimulated,
    sdkInitialized,
    flowStage,
    connectedReader,
    discoveredReaders,
    currentPaymentIntent,
    error,
    lastTransactionId,
    setFlowStage,
    setError,
    setConnectedReader,
    setCurrentPaymentIntent,
    setLastTransactionId,
    softReset,
  } = usePaymentStore();

  // Run payment flow
  const runPaymentFlow = async () => {
    if (hasStartedFlow.current) return;
    hasStartedFlow.current = true;

    try {
      console.log("[PAYMENT] Starting payment flow");

      // Step 1: Check permissions
      setFlowStage("requesting_permissions");
      const hasPermissions = await checkPaymentPermissionsStatus();

      if (!hasPermissions) {
        const granted = await requestPaymentPermissionsIfNeeded();
        if (!granted) {
          throw new Error(
            "Location permissions are required for payment processing"
          );
        }
      }

      // Step 2: Clear any existing connections
      try {
        await terminal.disconnectReader();
        console.log("[PAYMENT] Cleared existing reader connection");
      } catch (e) {
        // Expected if no reader connected
      }

      // Step 3: Discover readers
      setFlowStage("discovering_readers");

      console.log("[PAYMENT] Starting reader discovery...");
      const discoverResult = await terminal.discoverReaders({
        discoveryMethod: "bluetoothScan",
        simulated: isSimulated,
        timeout: 15000,
      });

      if (discoverResult.error) {
        throw new Error(discoverResult.error.message);
      }

      console.log("[PAYMENT] Discovery started, waiting for readers...");
    } catch (error: any) {
      console.error("[PAYMENT] Flow failed:", error);
      setError(error.message);
      hasStartedFlow.current = false;
    }
  };

  // Connect to reader when discovered
  useEffect(() => {
    if (flowStage === "discovering_readers" && discoveredReaders.length > 0) {
      connectToReader(discoveredReaders[0]);
    }
  }, [flowStage, discoveredReaders]);

  // Connect to reader
  const connectToReader = async (reader: Reader.Type) => {
    try {
      console.log("[PAYMENT] Connecting to reader:", reader.label);
      setFlowStage("connecting_reader");

      const result = await terminal.connectReader(
        {
          reader,
          locationId: "1",
          autoReconnectOnUnexpectedDisconnect: false,
        },
        "bluetoothScan"
      );

      if (result.error) {
        throw new Error(result.error.message);
      }

      console.log("[PAYMENT] Connected successfully");
      setConnectedReader(result.reader);
    } catch (error: any) {
      console.error("[PAYMENT] Reader connection failed:", error);
      setError(`Reader connection failed: ${error.message}`);
    }
  };

  // Process payment when reader is ready
  const processPayment = async () => {
    try {
      setFlowStage("creating_payment");
      syncWithAppStore();

      console.log("[PAYMENT] Order:", order);

      // Validate order
      if (!order.location_id) throw new Error("Location not selected");
      if (!order.type_id) throw new Error("Order type not selected");
      if (!order.items?.length) throw new Error("No items in order");

      console.log("[PAYMENT] Creating payment intent...");

      // Create payment intent on backend
      const response = await fetch(PAYMENT_INTENT_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order }),
      });

      if (!response.ok) {
        throw new Error(
          `Payment intent creation failed: ${response.statusText}`
        );
      }

      const { clientSecret } = await response.json();

      // Retrieve payment intent
      const retrieveResult = await terminal.retrievePaymentIntent(clientSecret);
      if (retrieveResult.error) {
        throw new Error(retrieveResult.error.message);
      }

      setCurrentPaymentIntent(retrieveResult.paymentIntent);
      setFlowStage("collecting_payment");

      // If simulated mode, wait for user action
      if (isSimulated) {
        console.log("[PAYMENT] Waiting for simulation action...");
        return;
      }

      // Real payment collection
      const collectResult = await terminal.collectPaymentMethod({
        paymentIntent: retrieveResult.paymentIntent,
      });

      if (collectResult.error) {
        throw new Error(collectResult.error.message);
      }

      setFlowStage("processing_payment");

      const confirmResult = await terminal.confirmPaymentIntent({
        paymentIntent: collectResult.paymentIntent,
      });

      if (confirmResult.error) {
        throw new Error(confirmResult.error.message);
      }

      // Payment successful
      setLastTransactionId(confirmResult.paymentIntent.id);
      setFlowStage("success");
    } catch (error: any) {
      console.error("[PAYMENT] Payment processing failed:", error);
      setError(error.message);
    }
  };

  // Simulation handlers
  const simulatePaymentSuccess = async () => {
    if (!isSimulated || !currentPaymentIntent) return;

    try {
      setFlowStage("processing_payment");
      await terminal.setSimulatedCard("4242424242424242");

      const collectResult = await terminal.collectPaymentMethod({
        paymentIntent: currentPaymentIntent,
      });

      if (collectResult.error) {
        throw new Error(collectResult.error.message);
      }

      const confirmResult = await terminal.confirmPaymentIntent({
        paymentIntent: collectResult.paymentIntent,
      });

      if (confirmResult.error) {
        throw new Error(confirmResult.error.message);
      }

      setLastTransactionId(`sim_${confirmResult.paymentIntent.id}`);
      setFlowStage("success");
    } catch (error: any) {
      setError(`Simulation failed: ${error.message}`);
    }
  };

  const simulatePaymentFailure = async () => {
    if (!isSimulated) return;
    setFlowStage("processing_payment");
    await terminal.setSimulatedCard("4000000000000002");
    setError("Payment declined (simulated)");
  };

  // Start flow when component mounts
  useEffect(() => {
    if (!isTerminalReady || !sdkInitialized) {
      console.log("[PAYMENT] Terminal not ready yet");
      return;
    }

    console.log("[PAYMENT] Component mounted, terminal ready");
    softReset();
    hasStartedFlow.current = false;
    runPaymentFlow();

    return () => {
      console.log("[PAYMENT] Leaving payment screen");
      hasStartedFlow.current = false;
    };
  }, [isTerminalReady, sdkInitialized]);

  // Process payment when reader connects
  useEffect(() => {
    if (flowStage === "ready" && connectedReader) {
      console.log("[PAYMENT] Reader ready, processing payment");
      processPayment();
    }
  }, [flowStage, connectedReader]);

  // Handle success navigation
  useEffect(() => {
    if (flowStage === "success") {
      const timer = setTimeout(() => {
        router.replace("/pages/orderComplete");
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [flowStage]);

  // Retry handler
  const handleRetry = () => {
    console.log("[PAYMENT] Retrying payment");
    hasStartedFlow.current = false;
    softReset();
    runPaymentFlow();
  };

  // Cancel handler
  const handleCancel = async () => {
    try {
      await terminal.cancelDiscovering();
    } catch (e) {}
    try {
      await terminal.disconnectReader();
    } catch (e) {}
    softReset();
    router.back();
  };

  // Show loading if terminal not ready
  if (!isTerminalReady || !sdkInitialized) {
    return (
      <View className="flex-1 bg-gray-50 items-center justify-center p-6">
        <ActivityIndicator size="large" color="#7c3aed" />
        <Text className="text-xl font-semibold text-gray-800 mt-4">
          Initializing Payment System
        </Text>
        <Text className="text-gray-600 text-center mt-2">Please wait...</Text>
      </View>
    );
  }

  // Main render
  return (
    <View className="flex-1 bg-gray-50 p-6 justify-between">
      {/* Header */}
      <View>
        <Text className="text-3xl font-bold text-center mb-2">Payment</Text>

        {/* Mode Indicator */}
        <View
          className={`border p-3 rounded-lg mb-6 items-center ${
            isSimulated
              ? "bg-blue-50 border-blue-200"
              : "bg-green-50 border-green-200"
          }`}
        >
          <Text
            className={`font-semibold text-lg ${
              isSimulated ? "text-blue-800" : "text-green-800"
            }`}
          >
            {isSimulated ? "🧪 Simulation Mode" : "⚡ Live Mode"}
          </Text>
          {connectedReader && (
            <Text
              className={`text-sm mt-1 ${
                isSimulated ? "text-blue-700" : "text-green-700"
              }`}
            >
              Connected to {connectedReader.label || "Reader"}
            </Text>
          )}
        </View>

        {/* Order Summary */}
        <View className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <Text className="text-xl font-semibold mb-4 text-gray-800">
            Order Summary
          </Text>
          <View className="flex-row justify-between items-center mb-2">
            <Text className="text-gray-600 text-lg">Items:</Text>
            <Text className="text-gray-800 text-lg font-medium">
              {formatQuantity(
                order.items.reduce(
                  (acc: number, item: any) => acc + item.quantity,
                  0
                )
              )}
            </Text>
          </View>
          <View className="border-t border-gray-200 my-3" />
          <View className="flex-row justify-between items-center">
            <Text className="text-xl font-bold text-gray-800">Total:</Text>
            <Text className="text-2xl font-bold text-purple-600">
              {formatCurrency(orderTotal)}
            </Text>
          </View>
        </View>
      </View>

      {/* Status Display */}
      <View className="flex-1 items-center justify-center">
        {flowStage === "requesting_permissions" && <PermissionRequest />}

        {[
          "initializing",
          "discovering_readers",
          "connecting_reader",
          "creating_payment",
          "processing_payment",
        ].includes(flowStage) && <ProcessingStatus stage={flowStage} />}

        {flowStage === "collecting_payment" && !isSimulated && (
          <CollectingStatus />
        )}

        {flowStage === "collecting_payment" && isSimulated && (
          <SimulationControls
            onSuccess={simulatePaymentSuccess}
            onFailure={simulatePaymentFailure}
          />
        )}

        {flowStage === "success" && (
          <SuccessStatus transactionId={lastTransactionId} />
        )}

        {flowStage === "error" && (
          <ErrorStatus error={error} onRetry={handleRetry} />
        )}
      </View>

      {/* Actions */}
      <View className="gap-3">
        {flowStage === "error" && (
          <TouchableOpacity
            onPress={handleRetry}
            className="bg-purple-600 p-4 rounded-lg"
          >
            <Text className="text-white text-center text-lg font-bold">
              Try Again
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          onPress={handleCancel}
          disabled={["creating_payment", "processing_payment"].includes(
            flowStage
          )}
          className={`p-4 rounded-xl ${
            ["creating_payment", "processing_payment"].includes(flowStage)
              ? "bg-gray-100"
              : "bg-gray-200"
          }`}
        >
          <Text
            className={`text-center text-lg font-semibold ${
              ["creating_payment", "processing_payment"].includes(flowStage)
                ? "text-gray-400"
                : "text-gray-800"
            }`}
          >
            Cancel
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// Status Components
const PermissionRequest = () => (
  <View className="items-center">
    <Ionicons name="location" size={128} color="#f59e0b" />
    <Text className="text-2xl mt-4 text-gray-700 font-semibold">
      Requesting Permissions
    </Text>
    <Text className="text-gray-500 mt-1 text-center px-4">
      Location access is needed to discover Bluetooth payment readers
    </Text>
    <ActivityIndicator size="large" color="#7c3aed" className="mt-6" />
  </View>
);

const ProcessingStatus = ({ stage }: { stage: string }) => {
  const getStageDisplay = () => {
    switch (stage) {
      case "initializing":
        return "Initializing payment system...";
      case "discovering_readers":
        return "Searching for card readers...";
      case "connecting_reader":
        return "Connecting to reader...";
      case "creating_payment":
        return "Creating payment...";
      case "processing_payment":
        return "Processing payment...";
      default:
        return "Processing...";
    }
  };

  return (
    <View className="items-center">
      <ActivityIndicator size="large" color="#7c3aed" />
      <Text className="text-2xl mt-4 text-gray-700">{getStageDisplay()}</Text>
    </View>
  );
};

const CollectingStatus = () => (
  <View className="items-center">
    <Ionicons name="card" size={128} color="#7c3aed" />
    <Text className="text-2xl mt-4 text-gray-700 font-semibold">
      Present payment method
    </Text>
    <Text className="text-gray-500 mt-1">
      Tap, insert, or swipe card on the reader
    </Text>
  </View>
);

const SimulationControls = ({
  onSuccess,
  onFailure,
}: {
  onSuccess: () => void;
  onFailure: () => void;
}) => (
  <View className="bg-blue-50 border-2 border-blue-200 p-6 rounded-xl">
    <Text className="text-blue-900 font-bold text-lg text-center mb-4">
      🧪 Simulation Mode
    </Text>
    <View className="flex-row gap-3">
      <TouchableOpacity
        onPress={onSuccess}
        className="flex-1 bg-green-600 p-4 rounded-xl"
      >
        <Text className="text-white font-semibold text-center">✅ Success</Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={onFailure}
        className="flex-1 bg-red-600 p-4 rounded-xl"
      >
        <Text className="text-white font-semibold text-center">❌ Failure</Text>
      </TouchableOpacity>
    </View>
  </View>
);

const SuccessStatus = ({ transactionId }: { transactionId: string | null }) => (
  <View className="items-center">
    <Ionicons name="checkmark-circle" size={128} color="#16a34a" />
    <Text className="text-2xl mt-2 text-green-700 font-semibold">
      Payment Successful
    </Text>
    {transactionId && (
      <Text className="text-gray-500 mt-2 text-xs">ID: {transactionId}</Text>
    )}
  </View>
);

const ErrorStatus = ({
  error,
  onRetry,
}: {
  error: string | null;
  onRetry: () => void;
}) => (
  <View className="items-center">
    <Ionicons name="close-circle" size={128} color="#dc2626" />
    <Text className="text-2xl mt-2 text-red-700 font-semibold">
      Payment Failed
    </Text>
    <Text className="text-gray-500 mt-2 text-center px-4">
      {error || "Please try again"}
    </Text>
  </View>
);

export default PaymentScreen;
