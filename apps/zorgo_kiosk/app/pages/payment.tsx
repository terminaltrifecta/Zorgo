import React, { useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

// Store imports
import { useOrderStore } from "../store/useOrderStore";
import { usePaymentStore } from "../store/usePaymentStore";
import { useAppStore } from "../store/useAppStore";
import { formatCurrency, formatQuantity } from "../lib/utils/formatters";
import { useStripeTerminal } from "@stripe/stripe-terminal-react-native";
import type { Reader } from "@stripe/stripe-terminal-react-native";

const PAYMENT_INTENT_URL = "https://railway.zorgotech.com/create-payment-intent";

function PaymentScreen() {
  const router = useRouter();
  
  // Store data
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

  const { checkPaymentPermissionsStatus, requestPaymentPermissionsIfNeeded } = useAppStore();
  const orderTotal = getFinalTotal();

  // Initialize Stripe Terminal hook with proper context
  const terminal = useStripeTerminal({
    onUpdateDiscoveredReaders: (readers: Reader.Type[]) => {
      console.log(`[PAYMENT] ${readers.length} readers discovered`);
      setDiscoveredReaders(readers);
      
      if (flowStage === "discovering_readers" && readers.length > 0) {
        setFlowStage("connecting_reader");
        connectFirstReader(readers[0]);
      }
    },
    onDidChangeConnectionStatus: (status: Reader.ConnectionStatus) => {
      console.log("[PAYMENT] Connection status changed:", status);
    },
  });

  // SDK operation functions - simplified without cascading calls
  const initializeTerminal = async () => {
    try {
      console.log("[PAYMENT] Calling terminal initialize...");
      const result = await terminal.initialize();
      
      if (result.error) {
        throw new Error(result.error.message || "Initialization failed");
      }

      console.log("[PAYMENT] Terminal initialized successfully");
      setFlowStage("requesting_permissions");
      // Don't cascade - let flow progression handle next step
    } catch (error: any) {
      console.error("[PAYMENT] Initialization failed:", error);
      setError(`Initialization failed: ${error.message}`);
    }
  };

  const requestPermissions = async () => {
    try {
      const hasPermissions = await checkPaymentPermissionsStatus();
      
      if (!hasPermissions) {
        const granted = await requestPaymentPermissionsIfNeeded();
        if (!granted) {
          throw new Error("Location permissions required");
        }
      }

      console.log("[PAYMENT] Permissions verified");
      setFlowStage("discovering_readers");
      // Don't cascade - let flow progression handle next step
    } catch (error: any) {
      console.error("[PAYMENT] Permission request failed:", error);
      setError(`Permission failed: ${error.message}`);
    }
  };

  const discoverReaders = async () => {
    try {
      console.log("[PAYMENT] Starting reader discovery...");

      // disconnect any connected reader first
      try {
        await terminal.disconnectReader();
        console.log("[PAYMENT] Disconnected any existing reader");
      } catch (e) {
        // Ignore disconnection errors if no reader was connected
        console.log("[PAYMENT] No existing reader to disconnect");
      }

      // Add a small delay to ensure cleanup is complete
      await new Promise(resolve => setTimeout(resolve, 500));

      const result = await terminal.discoverReaders({
        discoveryMethod: "bluetoothScan",
        simulated: isSimulated,
        timeout: 15000, // Reduced timeout from 30s to 15s
      });

      if (result.error) {
        throw new Error(result.error.message || "Reader discovery failed");
      }

      console.log("[PAYMENT] Reader discovery initiated successfully");
      // Progress happens in onUpdateDiscoveredReaders callback
    } catch (error: any) {
      console.error("[PAYMENT] Reader discovery failed:", error);
      setError(`Reader discovery failed: ${error.message}`);
    }
  };

  const connectFirstReader = async (reader: Reader.Type) => {
    try {
      console.log("[PAYMENT] Connecting to reader...");

      const result = await terminal.connectReader(
        {
          reader: reader,
          locationId: "1",
          autoReconnectOnUnexpectedDisconnect: false,
        },
        "bluetoothScan"
      );

      if (result.error) {
        throw new Error(result.error.message || "Reader connection failed");
      }

      console.log("[PAYMENT] Reader connected successfully");
      setConnectedReader(result.reader);
      setFlowStage("ready");
    } catch (error: any) {
      console.error("[PAYMENT] Reader connection failed:", error);
      setError(`Reader connection failed: ${error.message}`);
    }
  };

  const createAndProcessPayment = async (order: any) => {
    if (flowStage !== "ready" || !connectedReader) {
      setError("Payment system not ready");
      return;
    }

    try {
      setFlowStage("creating_payment");
      setError(null);

      // Sync order data with app store before payment
      syncWithAppStore();
      
      // Validate required order fields
      if (!order.location_id || order.location_id === 0) {
        console.log(" [Payment] order : ", JSON.stringify(order));
        throw new Error("Location not selected. Please select a location in settings.");
      }
      
      if (!order.type_id || order.type_id === 0) {
        throw new Error("Order type not selected. Please select dine-in or carry-out.");
      }
      
      if (!order.items || order.items.length === 0) {
        throw new Error("No items in order");
      }

      // Create payment intent
      const paymentResponse = await fetch(PAYMENT_INTENT_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order }),
      });

      if (!paymentResponse.ok) {
        throw new Error(`Payment intent creation failed: ${JSON.stringify(paymentResponse)}`);
      }

      const paymentData = await paymentResponse.json();
      const retrieveResult = await terminal.retrievePaymentIntent(paymentData.clientSecret);

      if (retrieveResult.error) {
        throw new Error(retrieveResult.error.message || "Failed to retrieve payment intent");
      }

      setCurrentPaymentIntent(retrieveResult.paymentIntent);
      setFlowStage("collecting_payment");

      // If not simulated, start real payment collection
      if (!isSimulated) {
        await processRealPayment(retrieveResult.paymentIntent);
      }
    } catch (error: any) {
      console.error("[PAYMENT] Payment creation failed:", error);
      setError(`Payment creation failed: ${error.message}`);
    }
  };

  const processRealPayment = async (paymentIntent: any) => {
    try {
      const collectResult = await terminal.collectPaymentMethod({
        paymentIntent,
      });

      if (collectResult.error) {
        throw new Error(collectResult.error.message || "Payment collection failed");
      }

      setFlowStage("processing_payment");

      const confirmResult = await terminal.confirmPaymentIntent({
        paymentIntent: collectResult.paymentIntent,
      });

      if (confirmResult.error) {
        throw new Error(confirmResult.error.message || "Payment confirmation failed");
      }

      setLastTransactionId(confirmResult.paymentIntent.id);
      setFlowStage("success");
      console.log("[PAYMENT] Payment processed successfully");
    } catch (error: any) {
      console.error("[PAYMENT] Real payment failed:", error);
      setError(`Payment failed: ${error.message}`);
    }
  };

  const simulatePaymentSuccess = async () => {
    if (!isSimulated || !currentPaymentIntent) {
      setError("Cannot simulate in current state");
      return;
    }

    try {
      setFlowStage("processing_payment");

      await terminal.setSimulatedCard("4242424242424242");
      
      const collectResult = await terminal.collectPaymentMethod({
        paymentIntent: currentPaymentIntent,
      });

      if (collectResult.error) {
        throw new Error(collectResult.error.message || "Simulated collection failed");
      }

      const confirmResult = await terminal.confirmPaymentIntent({
        paymentIntent: collectResult.paymentIntent,
      });

      if (confirmResult.error) {
        throw new Error(confirmResult.error.message || "Simulated confirmation failed");
      }

      setLastTransactionId(`sim_${confirmResult.paymentIntent.id}`);
      setFlowStage("success");
      console.log("[PAYMENT] Payment simulation successful");
    } catch (error: any) {
      console.error("[PAYMENT] Payment simulation failed:", error);
      setError(`Payment simulation failed: ${error.message}`);
    }
  };

  const simulatePaymentFailure = async () => {
    if (!isSimulated) {
      setError("Simulation only available in simulated mode");
      return;
    }

    try {
      setFlowStage("processing_payment");
      
      await terminal.setSimulatedCard("4000000000000002");
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      setError("Simulated payment failure");
    } catch (error: any) {
      console.error("[PAYMENT] Payment simulation error:", error);
      setError(`Payment simulation error: ${error.message}`);
    }
  };

  const retryFlow = () => {
    reset();
    setFlowStage("initializing");
  };

  // Handle flow progression based on stage changes
  useEffect(() => {
    const handleFlowProgression = async () => {
      switch (flowStage) {
        case "initializing":
          await initializeTerminal();
          break;
        case "requesting_permissions":
          await requestPermissions();
          break;
        case "discovering_readers":
          await discoverReaders();
          break;
        default:
          break;
      }
    };

    handleFlowProgression();
  }, [flowStage]);

  // Start the payment flow when component mounts - simple mount effect
  useEffect(() => {
    console.log("[PAYMENT] Setting up payment flow");
    setFlowStage("initializing");
    
    // Cleanup function to cancel any ongoing operations
    return () => {
      console.log("[PAYMENT] Component unmounting, cleaning up...");
      // Disconnect any connected reader
      terminal.disconnectReader().catch(() => {
        // Ignore errors during cleanup
      });
    };
  }, []); // Empty dependency array - only run on mount

  // Handle successful payment
  useEffect(() => {
    if (flowStage === "success") {
      clearCart();
      setTimeout(() => {
        router.replace("/pages/orderComplete");
      }, 2000);
    }
  }, [flowStage, clearCart, router]);

  // Action handlers
  const handleStartPayment = () => {
    createAndProcessPayment(order);
  };

  const handleCancel = () => {
    reset();
    router.back();
  };

  return (
    <View className="flex-1 bg-gray-50 p-6 justify-between">
      {/* Header */}
      <View>
        <Text className="text-3xl font-bold text-center mb-2">Payment</Text>

        {/* Mode Banner */}
        <View className={`border p-3 rounded-lg mb-6 items-center ${
          isSimulated ? "bg-blue-50 border-blue-200" : "bg-green-50 border-green-200"
        }`}>
          <Text className={`font-semibold text-lg ${
            isSimulated ? "text-blue-800" : "text-green-800"
          }`}>
            {isSimulated ? "🧪 Simulation Mode" : "⚡ Live Mode"}
          </Text>
          {connectedReader && (
            <Text className={`text-sm mt-1 ${isSimulated ? "text-blue-700" : "text-green-700"}`}>
              Connected to {connectedReader.label || "Reader"}
            </Text>
          )}
        </View>

        {/* Order Summary */}
        <View className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <Text className="text-xl font-semibold mb-4 text-gray-800">Order Summary</Text>
          <View className="flex-row justify-between items-center mb-2">
            <Text className="text-gray-600 text-lg">Items:</Text>
            <Text className="text-gray-800 text-lg font-medium">
              {formatQuantity(order.items.reduce((acc: number, item: any) => acc + item.quantity, 0))}
            </Text>
          </View>
          <View className="border-t border-gray-200 my-3" />
          <View className="flex-row justify-between items-center">
            <Text className="text-xl font-bold text-gray-800">Total:</Text>
            <Text className="text-2xl font-bold text-purple-600">{formatCurrency(orderTotal)}</Text>
          </View>
        </View>
      </View>

      {/* Main Content */}
      <View className="flex-1 items-center justify-center">
        {flowStage === "requesting_permissions" && (
          <PermissionRequest />
        )}
        
        {["initializing", "discovering_readers", "connecting_reader", "creating_payment", "processing_payment"].includes(flowStage) && (
          <ProcessingStatus stage={flowStage} />
        )}
        
        {flowStage === "ready" && (
          <ReadyToPayStatus onStart={handleStartPayment} />
        )}
        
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

      {/* Action Buttons */}
      <View className="gap-3">
        {flowStage === "error" && (
          <TouchableOpacity onPress={retryFlow} className="bg-purple-600 p-4 rounded-lg">
            <Text className="text-white text-center text-lg font-bold">Try Again</Text>
          </TouchableOpacity>
        )}
        
        <TouchableOpacity 
          onPress={handleCancel} 
          disabled={["creating_payment", "processing_payment"].includes(flowStage)} 
          className="bg-gray-200 p-4 rounded-xl"
        >
          <Text className="text-gray-800 text-center text-lg font-semibold">Cancel</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// Status Components
const PermissionRequest = () => (
  <View className="items-center">
    <Ionicons name="location" size={128} color="#f59e0b" />
    <Text className="text-2xl mt-4 text-gray-700 font-semibold">Requesting Permissions</Text>
    <Text className="text-gray-500 mt-1 text-center px-4">
      Location access is needed to discover Bluetooth payment readers
    </Text>
    <ActivityIndicator size="large" color="#7c3aed" className="mt-6" />
  </View>
);

const ProcessingStatus = ({ stage }: { stage: string }) => {
  const getStageDisplay = (stage: string) => {
    switch (stage) {
      case "initializing": return "Initializing payment system...";
      case "requesting_permissions": return "Requesting permissions...";
      case "discovering_readers": return "Finding readers...";
      case "connecting_reader": return "Connecting to reader...";
      case "creating_payment": return "Creating payment...";
      case "processing_payment": return "Processing payment...";
      default: return "Processing...";
    }
  };

  return (
    <View className="items-center">
      <ActivityIndicator size="large" color="#7c3aed" />
      <Text className="text-2xl mt-4 text-gray-700">{getStageDisplay(stage)}</Text>
    </View>
  );
};

const ReadyToPayStatus = ({ onStart }: { onStart: () => void }) => (
  <View className="items-center">
    <Ionicons name="checkmark-circle" size={128} color="#16a34a" />
    <Text className="text-2xl mt-4 text-gray-700 font-semibold">Reader Connected</Text>
    <Text className="text-gray-500 mt-1">Ready to process payment</Text>
    <TouchableOpacity onPress={onStart} className="bg-purple-600 px-8 py-4 rounded-lg mt-6">
      <Text className="text-white text-xl font-bold">Start Payment</Text>
    </TouchableOpacity>
  </View>
);

const CollectingStatus = () => (
  <View className="items-center">
    <Ionicons name="card" size={128} color="#7c3aed" />
    <Text className="text-2xl mt-4 text-gray-700 font-semibold">Present payment method</Text>
    <Text className="text-gray-500 mt-1">Tap, insert, or swipe card on the reader</Text>
  </View>
);

const SimulationControls = ({ onSuccess, onFailure }: { onSuccess: () => void, onFailure: () => void }) => (
  <View className="bg-blue-50 border border-blue-200 p-3 rounded-lg">
    <Text className="text-blue-800 font-semibold text-sm text-center mb-2">🧪 Simulation Controls</Text>
    <View className="flex-row gap-2">
      <TouchableOpacity onPress={onSuccess} className="flex-1 bg-green-500 p-3 rounded-lg">
        <Text className="text-white text-center text-base font-bold">✅ Success</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={onFailure} className="flex-1 bg-red-500 p-3 rounded-lg">
        <Text className="text-white text-center text-base font-bold">❌ Failure</Text>
      </TouchableOpacity>
    </View>
  </View>
);

const SuccessStatus = ({ transactionId }: { transactionId: string | null }) => (
  <View className="items-center">
    <Ionicons name="checkmark-circle" size={128} color="#16a34a" />
    <Text className="text-2xl mt-2 text-green-700 font-semibold">Payment Successful</Text>
    {transactionId && (
      <View className="mt-4 bg-green-50 border border-green-200 p-3 rounded-lg">
        <Text className="text-green-800 font-semibold text-sm text-center">Transaction Complete</Text>
        <Text className="text-green-700 text-xs mt-1 text-center">ID: {transactionId}</Text>
      </View>
    )}
    <Text className="text-gray-500 mt-2">Redirecting to order confirmation...</Text>
  </View>
);

const ErrorStatus = ({ error, onRetry }: { error: string | null, onRetry: () => void }) => (
  <View className="items-center">
    <Ionicons name="close-circle" size={128} color="#dc2626" />
    <Text className="text-2xl mt-2 text-red-700 font-semibold">Payment Failed</Text>
    <Text className="text-gray-500 mt-1 text-center px-4">{error || "Please try again"}</Text>
    <TouchableOpacity onPress={onRetry} className="bg-red-600 px-6 py-3 rounded-lg mt-4">
      <Text className="text-white text-lg font-bold">Try Again</Text>
    </TouchableOpacity>
  </View>
);

export default PaymentScreen;