import React, { useEffect, useState, useRef, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Animated,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

// Store imports
import { useOrderStore } from "../store/useOrderStore";
import { usePaymentStore } from "../store/usePaymentStore";
import { useAppStore } from "../store/useAppStore";
import { ErrorModal } from "../components/ErrorModal";
import { formatCurrency, formatQuantity } from "../lib/utils/formatters";
import { useStripeTerminal } from "@stripe/stripe-terminal-react-native";
import type { Reader } from "@stripe/stripe-terminal-react-native";
import type { Order } from "../interfaces";
import { createAppError } from "../lib/errors/handlers";

type PaymentStatus =
  | "idle"
  | "creating"
  | "ready"
  | "processing"
  | "success"
  | "failure";

function PaymentScreen() {
  const router = useRouter();
  const animValue = useRef(new Animated.Value(0)).current;

  // Store hooks
  const { order, getFinalTotal, clearCart } = useOrderStore();
  const { 
    selectedLocation,
    permissions,
    permissionChecking,
    permissionError,
    checkPaymentPermissionsStatus,
    requestPaymentPermissionsIfNeeded,
    clearPermissionErrors,
  } = useAppStore();
  const {
    isSimulated,
    initializationStage,
    connectionStage,
    paymentStatus,
    connectedReader,
    discoveredReaders,
    initializeStripeTerminalHook,
    initializeStripeTerminal,
    connectToReader,
    createAndProcessPayment,
    simulatePaymentSuccess,
    simulatePaymentFailure,
    clearPaymentState,
  } = usePaymentStore();

  // Local state for UI management
  const [error, setError] = useState<any>(null);
  const [webhookInfo, setWebhookInfo] = useState<any>(null);
  const discoveryAttempted = useRef(false);

  const orderTotal = getFinalTotal();

  // Connection handler - defined before useStripeTerminal to avoid reference errors
  const handleConnectToReader = async (reader?: Reader.Type) => {
    try {
      setError(null);
      console.log(`[PAYMENT] Attempting to connect to reader: ${reader?.label || reader?.serialNumber}`);
      await connectToReader(reader);
    } catch (error: any) {
      console.error("[PAYMENT UI] Auto-connection failed:", error);
      setError(error.message);
    }
  };

  // Initialize the Stripe Terminal hook with simplified callbacks
  const terminal = useStripeTerminal({
    onUpdateDiscoveredReaders: (readers: Reader.Type[]) => {
      console.log(`[PAYMENT] Discovered ${readers.length} readers`);
      usePaymentStore.setState({ discoveredReaders: readers });
      
      // Auto-connect to first reader when discovered
      if (readers.length > 0 && !connectedReader) {
        const targetReader = readers[0];
        console.log(`[PAYMENT] Auto-connecting to ${targetReader.label || targetReader.serialNumber}`);
        
        // Use setTimeout to ensure this runs after the callback completes
        setTimeout(() => {
          handleConnectToReader(targetReader);
        }, 100);
      }
    },
    onDidChangeConnectionStatus: (status: Reader.ConnectionStatus) => {
      console.log("[PAYMENT] Connection status changed:", status);
      // Note: Removed automatic state clearing to prevent callback loops
      // Genuine disconnections will be handled by explicit disconnect calls
    },
  });

  // Stabilized functions to prevent infinite loops
  const stableInitializeTerminal = useCallback(async () => {
    return initializeStripeTerminal();
  }, [initializeStripeTerminal]);

  const stableCheckPermissions = useCallback(async () => {
    return checkPaymentPermissionsStatus();
  }, [checkPaymentPermissionsStatus]);

  // Single initialization effect
  useEffect(() => {
    const initializePayment = async () => {
      try {
        initializeStripeTerminalHook(terminal);
        
        if (initializationStage === 'idle') {
          console.log('[PAYMENT UI] Checking permissions before initialization...');
          const hasPermissions = await stableCheckPermissions();
          
          if (!hasPermissions) {
            console.log('[PAYMENT UI] Permissions not granted - waiting for user to grant');
            return;
          }
          
          console.log('[PAYMENT UI] Permissions verified - proceeding with initialization');
          await stableInitializeTerminal();
        }
      } catch (error: any) {
        console.error('[PAYMENT UI] Initialization failed:', error);
        setError(error.message);
      }
    };

    initializePayment();
  }, [terminal, initializeStripeTerminalHook, initializationStage, stableInitializeTerminal, stableCheckPermissions]);

  // Auto-discover readers when terminal becomes ready
  useEffect(() => {
    if (initializationStage === 'ready' && connectionStage === 'idle' && discoveredReaders.length === 0 && !connectedReader && !discoveryAttempted.current) {
      const startDiscovery = async () => {
        try {
          discoveryAttempted.current = true;
          await usePaymentStore.getState().discoverReaders();
        } catch (error: any) {
          console.error('[PAYMENT UI] Reader discovery failed:', error);
          setError(error.message);
          discoveryAttempted.current = false; // Allow retry on error
        }
      };
      
      startDiscovery();
    }
  }, [initializationStage, connectionStage, discoveredReaders.length, connectedReader]);

  useEffect(() => {
    if (paymentStatus === "success") {
      handlePaymentSuccess();
    }
  }, [paymentStatus]);

  const handlePaymentSuccess = () => {
    setTimeout(() => {
      clearCart();
      clearPaymentState();
      router.replace("/pages/orderComplete");
    }, 2000);
  };

  const startPayment = async () => {
    if (!selectedLocation) {
      setError("No location selected");
      return;
    }

    try {
      await createAndProcessPayment(order);
    } catch (error: any) {
      console.error("[PAYMENT UI] Payment failed:", error);
      setError(error.message);
    }
  };

  const animateAndNavigate = (newStatus: "success" | "failure") => {
    Animated.timing(animValue, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start(() => {
      if (newStatus === "success") {
        setTimeout(() => {
          clearCart();
          clearPaymentState();
          router.replace("/pages/orderComplete");
        }, 800);
      }
    });
  };

  const handleSimulateSuccess = async () => {
    try {
      await simulatePaymentSuccess();
      setWebhookInfo({ orderId: `order_${Date.now()}`, webhookTriggered: true });
    } catch (error: any) {
      setError(error.message);
    }
  };

  const handleSimulateFailure = async () => {
    try {
      await simulatePaymentFailure();
    } catch (error: any) {
      setError(error.message);
    }
  };

  const handlePermissionRequest = async () => {
    try {
      clearPermissionErrors();
      setError(null);
      
      const granted = await requestPaymentPermissionsIfNeeded();
      if (granted) {
        console.log("[PAYMENT UI] Permissions granted, reinitializing terminal");
        // Reinitialize terminal after permissions are granted
        if (initializationStage !== 'ready') {
          await initializeStripeTerminal();
        }
      }
    } catch (error: any) {
      console.error("[PAYMENT UI] Permission request failed:", error);
      setError(error.message);
    }
  };


  const handleRetry = async () => {
    try {
      setError(null);
      clearPaymentState();
      clearPermissionErrors();
      
      // Check permissions first if not in simulation mode
      if (!isSimulated) {
        console.log("[PAYMENT UI] Checking permissions before retry...");
        const hasPermissions = await checkPaymentPermissionsStatus();
        if (!hasPermissions) {
          console.log("[PAYMENT UI] Permissions not granted, requesting...");
          const granted = await requestPaymentPermissionsIfNeeded();
          if (!granted) {
            setError("Location permission is required to connect to payment readers. Please grant permission to continue.");
            return;
          }
        }
        console.log("[PAYMENT UI] Permissions verified, proceeding with retry...");
      }
      
      // Reinitialize the terminal
      if (initializationStage !== 'ready') {
        console.log("[PAYMENT UI] Reinitializing Stripe Terminal...");
        await initializeStripeTerminal();
      } else if (connectionStage === 'error' || connectionStage === 'idle') {
        console.log("[PAYMENT UI] Attempting to discover readers...");
        await usePaymentStore.getState().discoverReaders();
      }
    } catch (error: any) {
      console.error("[PAYMENT UI] Retry failed:", error);
      setError(error.message);
    }
  };

  const handleCancel = () => {
    clearPaymentState();
    router.back();
  };

  const closeError = () => setError(null);

  // Early return for missing location
  if (!selectedLocation?.location_id) {
    console.log("No location selected", selectedLocation);

    return (
      <View className="flex-1 bg-gray-50 p-6 justify-center items-center">
        <Text className="text-xl text-red-600 text-center mb-4">
          Error: Location not selected
        </Text>
        <TouchableOpacity
          onPress={() => router.back()}
          className="bg-gray-500 p-4 rounded-lg"
        >
          <Text className="text-white text-center">Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isLoading =
    initializationStage === "initializing" ||
    connectionStage === "discovering" ||
    connectionStage === "connecting" ||
    paymentStatus === "creating" ||
    paymentStatus === "processing" ||
    permissionChecking;

  const showSimulationControls = isSimulated && paymentStatus === "collecting";
  const showRetryButton =
    paymentStatus === "failure" || connectionStage === "error";

  return (
    <View className="flex-1 bg-gray-50 p-6 justify-between">
      {/* Header */}
      <View>
        <Text className="text-3xl font-bold text-center mb-2">Payment</Text>

        {/* Status Banner */}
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
          <Text
            className={`text-sm mt-1 ${
              isSimulated ? "text-blue-700" : "text-green-700"
            }`}
          >
            {connectionStage === "connected"
              ? `Connected to ${connectedReader?.label || "Reader"}`
              : `Reader Status: ${connectionStage}`}
          </Text>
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
                order.items.reduce((acc: number, item: any) => acc + item.quantity, 0)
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

      {/* Payment Status */}
      <View className="flex-1 items-center justify-center">
        {/* Checking/Requesting Permissions */}
        {permissionChecking && (
          <View className="items-center">
            <ActivityIndicator size="large" color="#7c3aed" />
            <Text className="text-2xl mt-4 text-gray-700">
              Checking permissions...
            </Text>
            <Text className="text-gray-500 mt-1">
              {permissions.location === 'denied' 
                ? "Requesting location access for Bluetooth scanning"
                : "Verifying payment permissions"
              }
            </Text>
          </View>
        )}

        {/* Permission Required - BLOCKS ALL OPERATIONS */}
        {!permissionChecking && permissions.location !== 'granted' && (
          <View className="items-center">
            <Ionicons name="location" size={128} color="#f59e0b" />
            <Text className="text-2xl mt-4 text-gray-700 font-semibold">
              Location Permission Required
            </Text>
            <Text className="text-gray-500 mt-1 text-center px-4">
              {permissionError || "Location access is needed to discover Bluetooth payment readers for secure payments"}
            </Text>
            <Text className="text-gray-400 mt-2 text-center px-4 text-sm">
              This permission is required by iOS/Android to scan for nearby Bluetooth devices
            </Text>
            <Text className="text-red-500 mt-2 text-center px-4 text-sm font-semibold">
              Payment system is blocked until permission is granted
            </Text>
            <TouchableOpacity
              onPress={handlePermissionRequest}
              className="bg-purple-600 px-8 py-4 rounded-lg mt-6"
            >
              <Text className="text-white text-xl font-bold">
                Grant Location Permission
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Initializing */}
        {initializationStage === "initializing" && !permissionChecking && permissions.location === 'granted' && (
          <View className="items-center">
            <ActivityIndicator size="large" color="#7c3aed" />
            <Text className="text-2xl mt-4 text-gray-700">
              Initializing payment system...
            </Text>
            <Text className="text-gray-500 mt-1">
              Setting up connection to reader
            </Text>
          </View>
        )}

        {/* Discovering/Connecting */}
        {(connectionStage === "discovering" ||
          connectionStage === "connecting") && permissions.location === 'granted' && (
          <View className="items-center">
            <ActivityIndicator size="large" color="#7c3aed" />
            <Text className="text-2xl mt-4 text-gray-700">
              {connectionStage === "discovering"
                ? "Finding readers..."
                : "Connecting to reader..."}
            </Text>
            <Text className="text-gray-500 mt-1">
              {connectionStage === "discovering"
                ? "Searching for available payment readers"
                : "Establishing connection to payment reader"}
            </Text>
          </View>
        )}

        {/* Creating Payment Intent */}
        {paymentStatus === "creating" && (
          <View className="items-center">
            <ActivityIndicator size="large" color="#7c3aed" />
            <Text className="text-2xl mt-4 text-gray-700">
              Creating payment intent...
            </Text>
            <Text className="text-gray-500 mt-1">
              Setting up payment with backend
            </Text>
          </View>
        )}

        {/* Auto-connecting after discovery */}
        {connectionStage === "idle" && discoveredReaders.length > 0 && !connectedReader && (
          <View className="items-center">
            <ActivityIndicator size="large" color="#7c3aed" />
            <Text className="text-2xl mt-4 text-gray-700">
              Auto-connecting to reader...
            </Text>
            <Text className="text-gray-500 mt-1">
              Connecting to {discoveredReaders[0]?.label || discoveredReaders[0]?.serialNumber || 'reader'}
            </Text>
          </View>
        )}

        {/* Ready to Start Payment */}
        {connectionStage === "connected" && paymentStatus === "idle" && (
          <View className="items-center">
            <Ionicons name="checkmark-circle" size={128} color="#16a34a" />
            <Text className="text-2xl mt-4 text-gray-700 font-semibold">
              Reader Connected
            </Text>
            <Text className="text-gray-500 mt-1">Ready to process payment</Text>
            <TouchableOpacity
              onPress={startPayment}
              className="bg-purple-600 px-8 py-4 rounded-lg mt-6"
            >
              <Text className="text-white text-xl font-bold">
                Start Payment
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Ready for Payment */}
        {paymentStatus === "collecting" && !showSimulationControls && (
          <View className="items-center">
            <Ionicons name="card" size={128} color="#7c3aed" />
            <Text className="text-2xl mt-4 text-gray-700 font-semibold">
              Present payment method
            </Text>
            <Text className="text-gray-500 mt-1">
              Tap, insert, or swipe card on the reader
            </Text>
          </View>
        )}

        {/* Processing */}
        {paymentStatus === "processing" && (
          <View className="items-center">
            <ActivityIndicator size="large" color="#7c3aed" />
            <Text className="text-2xl mt-4 text-gray-700">
              Processing payment...
            </Text>
            <Text className="text-gray-500 mt-1">
              Please wait while we process your payment
            </Text>
          </View>
        )}

        {/* Success */}
        {paymentStatus === "success" && (
          <View className="items-center">
            <Ionicons name="checkmark-circle" size={128} color="#16a34a" />
            <Text className="text-2xl mt-2 text-green-700 font-semibold">
              Payment Successful
            </Text>
            {webhookInfo && (
              <View className="mt-4 bg-green-50 border border-green-200 p-3 rounded-lg">
                <Text className="text-green-800 font-semibold text-sm text-center">
                  🎯 Enhanced Payment - Order Created
                </Text>
                <Text className="text-green-700 text-xs mt-1 text-center">
                  Order ID: {webhookInfo.orderId}
                </Text>
                {webhookInfo.webhookTriggered && (
                  <Text className="text-green-600 text-xs mt-1 text-center">
                    ✅ Processing completed successfully
                  </Text>
                )}
              </View>
            )}
            <Text className="text-gray-500 mt-2">
              Redirecting to order confirmation...
            </Text>
          </View>
        )}

        {/* Failure */}
        {paymentStatus === "failure" && (
          <View className="items-center">
            <Ionicons name="close-circle" size={128} color="#dc2626" />
            <Text className="text-2xl mt-2 text-red-700 font-semibold">
              Payment Failed
            </Text>
          </View>
        )}

        {/* Connection Error */}
        {connectionStage === "error" && (
          <View className="items-center">
            <Ionicons name="warning" size={128} color="#f59e0b" />
            <Text className="text-2xl mt-2 text-yellow-700 font-semibold">
              Connection Error
            </Text>
          </View>
        )}
      </View>

      {/* Action Buttons */}
      <View className="gap-3">
        {/* Simulation Controls */}
        {showSimulationControls && (
          <View className="bg-blue-50 border border-blue-200 p-3 rounded-lg">
            <Text className="text-blue-800 font-semibold text-sm text-center mb-2">
              🧪 Simulation Controls
            </Text>
            <View className="flex-row gap-2">
              <TouchableOpacity
                onPress={handleSimulateSuccess}
                disabled={isLoading}
                className="flex-1 bg-green-500 p-3 rounded-lg"
              >
                <Text className="text-white text-center text-base font-bold">
                  ✅ Simulate Success
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSimulateFailure}
                disabled={isLoading}
                className="flex-1 bg-red-500 p-3 rounded-lg"
              >
                <Text className="text-white text-center text-base font-bold">
                  ❌ Simulate Failure
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Retry Button */}
        {showRetryButton && (
          <TouchableOpacity
            onPress={handleRetry}
            disabled={isLoading}
            className="bg-purple-600 p-4 rounded-lg"
          >
            <Text className="text-white text-center text-lg font-bold">
              Try Again
            </Text>
          </TouchableOpacity>
        )}

        {/* Cancel Button */}
        <TouchableOpacity
          onPress={handleCancel}
          disabled={isLoading}
          className="bg-gray-200 p-4 rounded-xl active:bg-gray-300"
        >
          <Text className="text-gray-800 text-center text-lg font-semibold">
            Cancel
          </Text>
        </TouchableOpacity>
      </View>

      {/* Error Modal */}
      <ErrorModal
        visible={!!error}
        error={error ? createAppError(new Error(error)) : null}
        onClose={closeError}
        onRetry={handleRetry}
      />
    </View>
  );
}

export default PaymentScreen;
