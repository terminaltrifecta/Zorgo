import React, { useEffect } from "react";
import { View, Text, TouchableOpacity, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useOrderStore } from "../store/useOrderStore";
import { usePaymentStore } from "../store/usePaymentStore";
import { useAppStore } from "../store/useAppStore";
import { formatCurrency, formatQuantity } from "../lib/utils/formatters";
import { useStripeTerminal } from "@stripe/stripe-terminal-react-native";
import type { Reader } from "@stripe/stripe-terminal-react-native";

const PAYMENT_INTENT_URL = "http://localhost:4000/create-payment-intent";
// "https://railway.zorgotech.com/create-payment-intent";

function PaymentScreen() {
  const router = useRouter();
  const { order, getFinalTotal, clearCart, syncWithAppStore } = useOrderStore();
  const {
    isSimulated,
    flowStage,
    connectedReader,
    currentPaymentIntent,
    error,
    lastTransactionId,
    setFlowStage,
    setError,
    setDiscoveredReaders,
    setConnectedReader,
    setCurrentPaymentIntent,
    setLastTransactionId,
    reset,
  } = usePaymentStore();
  const { checkPaymentPermissionsStatus, requestPaymentPermissionsIfNeeded } =
    useAppStore();
  const orderTotal = getFinalTotal();

  // 1. Initialize Stripe Terminal
  const { 
    initialize,
    discoverReaders,
    connectReader: connectStripeReader,
    disconnectReader,
    retrievePaymentIntent,
    collectPaymentMethod,
    confirmPaymentIntent,
    setSimulatedCard,
    isInitialized,
    loading
  } = useStripeTerminal({
    onUpdateDiscoveredReaders: (readers: Reader.Type[]) => {
      console.log(`[TERMINAL] ${readers.length} readers discovered`);
      setDiscoveredReaders(readers);
      if (flowStage === "discovering_readers" && readers.length > 0) {
        connectToReader(readers[0]);
      }
    },
    onDidChangeConnectionStatus: (status: Reader.ConnectionStatus) => {
      console.log("[TERMINAL] Connection status changed:", status);
    },
  });

  // 2. Terminal initialization
  const initializeTerminal = async () => {
    try {
      console.log("[TERMINAL] initialize() starting");
      setFlowStage("initializing");
      const initResult = await initialize();
      if (initResult.error) throw new Error(initResult.error.message);
      console.log("[TERMINAL] initialize() success");
      setFlowStage("idle"); // Reset to idle so useEffect can trigger runPaymentFlow
      return true;
    } catch (error: any) {
      console.error("[TERMINAL] initialize() failed:", error);
      setError(error.message);
      return false;
    }
  };

  // 3. Core payment flow functions
  const runPaymentFlow = async () => {
    try {
      // Step 1: Request permissions
      setFlowStage("requesting_permissions");
      const hasPermissions = await checkPaymentPermissionsStatus();
      if (!hasPermissions) {
        const granted = await requestPaymentPermissionsIfNeeded();
        if (!granted) throw new Error("Location permissions required");
      }

      // Step 2: Discover readers
      setFlowStage("discovering_readers");
      setDiscoveredReaders([]); // Clear previous readers
      // Ensure clean disconnect before discovering
      console.log("[TERMINAL] disconnectReader() starting");
      await disconnectReader().catch((err) => {
        console.log(
          "[TERMINAL] Pre-discovery disconnect (expected):",
          err?.message
        );
      });
      console.log("[TERMINAL] disconnectReader() completed");

      console.log("[TERMINAL] discoverReaders() starting");
      const discoverResult = await discoverReaders({
        discoveryMethod: "bluetoothScan",
        simulated: isSimulated,
        timeout: 10000,
      });
      console.log("[TERMINAL] discoverReaders() success");
      if (discoverResult.error) throw new Error(discoverResult.error.message);
    } catch (error: any) {
      console.error("[PAYMENT] Flow failed:", error);
      setError(error.message);
    }
  };

  const connectToReader = async (reader: Reader.Type) => {
    try {
      console.log("[TERMINAL] connectReader() starting");
      setFlowStage("connecting_reader");
      const result = await connectStripeReader(
        { reader, locationId: "1", autoReconnectOnUnexpectedDisconnect: false },
        "bluetoothScan"
      );
      if (result.error) throw new Error(result.error.message);
      console.log("[TERMINAL] connectReader() success");

      setConnectedReader(result.reader);
      processPayment();
    } catch (error: any) {
      console.error("[TERMINAL] connectReader() failed:", error);
      setError(`Reader connection failed: ${error.message}`);
    }
  };

  const processPayment = async () => {
    try {
      setFlowStage("creating_payment");
      syncWithAppStore();

      console.log("[PAYMENT] Order:", order);

      // Validate order
      if (order.location_id === null) throw new Error("Location not selected");
      if (order.type_id === null) throw new Error("Order type not selected");
      if (!order.items?.length) throw new Error("No items in order");

      // Log the main cart features
      console.log("Order:", order);
      console.log("Order total:", orderTotal);
      console.log("Order items:", order.items);
      console.log("Order location:", order.location_id); // defaults to 0 (MUST BE FIXED)
      console.log("Order type:", order.type_id); // defaults to 0 (MUST BE FIXED)
      console.log("Method ID:", order.method_id); //defaults to 0 (MUST BE FIXED)

      // Ensure the order has a location_id, type_id, and method_id

      // Create payment intent
      const response = await fetch(PAYMENT_INTENT_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order }),
      });
      if (!response.ok) console.log("Payment intent creation failed", response);

      const { clientSecret } = await response.json();
      console.log("[TERMINAL] retrievePaymentIntent() starting");
      const retrieveResult = await retrievePaymentIntent(clientSecret);
      if (retrieveResult.error) throw new Error(retrieveResult.error.message);
      console.log("[TERMINAL] retrievePaymentIntent() success");

      setCurrentPaymentIntent(retrieveResult.paymentIntent);
      setFlowStage("collecting_payment");

      // Process payment based on mode
      if (isSimulated) {
        console.log("Simulated mode is active");
        return;
      }

      console.log("[TERMINAL] collectPaymentMethod() starting");
      const collectResult = await collectPaymentMethod({
        paymentIntent: retrieveResult.paymentIntent,
      });
      if (collectResult.error) throw new Error(collectResult.error.message);
      console.log("[TERMINAL] collectPaymentMethod() success");

      setFlowStage("processing_payment");
      console.log("[TERMINAL] confirmPaymentIntent() starting");
      const confirmResult = await confirmPaymentIntent({
        paymentIntent: collectResult.paymentIntent,
      });
      console.log("[TERMINAL] confirmPaymentIntent() success");
      if (confirmResult.error) throw new Error(confirmResult.error.message);

      setLastTransactionId(confirmResult.paymentIntent.id);
      setFlowStage("success");
    } catch (error: any) {
      console.error("[PAYMENT] Payment failed:", error);
      setError(error.message);
    }
  };

  // 5. Simulation functions
  const simulatePaymentSuccess = async () => {
    if (!isSimulated || !currentPaymentIntent)
      return setError("Cannot simulate");
    try {
      setFlowStage("processing_payment");
      console.log("[TERMINAL] setSimulatedCard() starting");
      await setSimulatedCard("4242424242424242");
      console.log("[TERMINAL] setSimulatedCard() success");
      console.log("[TERMINAL] collectPaymentMethod() starting (simulation)");
      const collectResult = await collectPaymentMethod({
        paymentIntent: currentPaymentIntent,
      });
      console.log("[TERMINAL] collectPaymentMethod() success (simulation)", collectResult);
      if (collectResult.error) throw new Error(collectResult.error.message);
      console.log("[TERMINAL] confirmPaymentIntent() starting (simulation)");
      const confirmResult = await confirmPaymentIntent({
        paymentIntent: currentPaymentIntent,
      });
      console.log("[TERMINAL] confirmPaymentIntent() success (simulation)");
      if (confirmResult.error) throw new Error(confirmResult.error.message);
      setLastTransactionId(`sim_${confirmResult.paymentIntent.id}`);
      setFlowStage("success");
    } catch (error: any) {
      setError(`Simulation failed: ${error.message}`);
    }
  };

  const simulatePaymentFailure = async () => {
    if (!isSimulated)
      return setError("Simulation only available in simulated mode");
    setFlowStage("processing_payment");
    console.log("[TERMINAL] setSimulatedCard() starting (failure)");
    await setSimulatedCard("4000000000000002");
    console.log("[TERMINAL] setSimulatedCard() success (failure)");
    setError("Simulated payment failure");
  };

  const retryFlow = async () => {
    console.log("[TERMINAL] Retrying flow - resetting state");
    reset();
    const ready = await initializeTerminal();
    if (ready) {
      runPaymentFlow();
    }
  };

  // 4. Effects
  useEffect(() => {
    console.log("[PAYMENT] Starting payment flow - resetting state first");
    reset(); // Clear any previous payment state
    initializeTerminal();
    
    return () => {
      console.log("[PAYMENT] Component unmounting - cleaning up terminal");
      // Reset store state
      reset();
      // Disconnect terminal and clear readers
      disconnectReader().catch((err: any) => {
        console.log("[TERMINAL] Disconnect error (expected):", err?.message);
      });
    };
  }, []);

  // Watch for terminal initialization completion
  useEffect(() => {
    console.log("[TERMINAL] isInitialized state:", isInitialized, "flowStage:", flowStage);
    if (isInitialized && flowStage === 'idle') {
      console.log("[TERMINAL] Terminal ready - starting payment flow");
      runPaymentFlow();
    }
  }, [isInitialized, flowStage]);

  useEffect(() => {
    if (flowStage === "success") {
      clearCart();
      router.replace("/pages/orderComplete");
    }
    console.log("flowStage", flowStage);
  }, [flowStage, clearCart, router]);

  const handleCancel = async () => {
    console.log("[PAYMENT] Canceling payment - cleaning up");
    // Disconnect terminal before navigating away
    console.log("[TERMINAL] Cancel disconnect starting");
    await disconnectReader().catch((err: any) => {
      console.log(
        "[TERMINAL] Cancel disconnect error (expected):",
        err?.message
      );
    });
    console.log("[TERMINAL] Cancel disconnect completed");
    reset();
    router.back();
  };

  // 5. Render
  return (
    <View className="flex-1 bg-gray-50 p-6 justify-between">
      {/* Header */}
      <View>
        <Text className="text-3xl font-bold text-center mb-2">Payment</Text>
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
              className={`text-sm mt-1 ${isSimulated ? "text-blue-700" : "text-green-700"}`}
            >
              Connected to {connectedReader.label || "Reader"}
            </Text>
          )}
        </View>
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
          "ready",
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
          <ErrorStatus error={error} onRetry={retryFlow} />
        )}
      </View>

      {/* Actions */}
      <View className="gap-3">
        {flowStage === "error" && (
          <TouchableOpacity
            onPress={retryFlow}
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
          className="bg-gray-200 p-4 rounded-xl"
        >
          <Text className="text-gray-800 text-center text-lg font-semibold">
            Cancel
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// 6. Status Components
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
  const getStageDisplay = (stage: string) => {
    switch (stage) {
      case "initializing":
        return "Initializing payment system...";
      case "requesting_permissions":
        return "Requesting permissions...";
      case "discovering_readers":
        return "Finding readers...";
      case "connecting_reader":
        return "Connecting to reader...";
      case "ready":
        return "Reader connected, starting payment...";
      case "creating_payment":
        return "Creating payment...";
      case "processing_payment":
        return "Processing payment...";
      default:
        return "Processing...";
    }
  };

  const getIcon = (stage: string) => {
    if (stage === "ready")
      return <Ionicons name="checkmark-circle" size={128} color="#16a34a" />;
    return <ActivityIndicator size="large" color="#7c3aed" />;
  };

  return (
    <View className="items-center">
      {getIcon(stage)}
      <Text className="text-2xl mt-4 text-gray-700">
        {getStageDisplay(stage)}
      </Text>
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
  <View className="bg-gradient-to-r from-blue-50 to-blue-100 border-2 border-blue-200 p-6 rounded-xl shadow-lg">
    <View className="items-center mb-4">
      <Text className="text-blue-900 font-bold text-lg">
        🧪 Simulation Mode
      </Text>
      <Text className="text-blue-600 text-sm mt-1">Test payment scenarios</Text>
    </View>
    <View className="flex-row gap-3">
      <TouchableOpacity
        onPress={onSuccess}
        className="flex-1 bg-green-600 p-4 rounded-xl shadow-md active:bg-green-700"
      >
        <View className="items-center">
          <Text className="text-white text-lg font-bold">✅</Text>
          <Text className="text-white font-semibold mt-1">Success</Text>
        </View>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={onFailure}
        className="flex-1 bg-red-600 p-4 rounded-xl shadow-md active:bg-red-700"
      >
        <View className="items-center">
          <Text className="text-white text-lg font-bold">❌</Text>
          <Text className="text-white font-semibold mt-1">Failure</Text>
        </View>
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
      <View className="mt-4 bg-green-50 border border-green-200 p-3 rounded-lg">
        <Text className="text-green-800 font-semibold text-sm text-center">
          Transaction Complete
        </Text>
        <Text className="text-green-700 text-xs mt-1 text-center">
          ID: {transactionId}
        </Text>
      </View>
    )}
    <Text className="text-gray-500 mt-2">
      Redirecting to order confirmation...
    </Text>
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
    <Text className="text-gray-500 mt-1 text-center px-4">
      {error || "Please try again"}
    </Text>
    <TouchableOpacity
      onPress={onRetry}
      className="bg-red-600 px-6 py-3 rounded-lg mt-4"
    >
      <Text className="text-white text-lg font-bold">Try Again</Text>
    </TouchableOpacity>
  </View>
);

export default PaymentScreen;
