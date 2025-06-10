import React, { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, Alert, Platform } from "react-native";
import { useAppSelector, useAppDispatch } from "../redux/store";
import { processPayment, fetchConnectionToken } from "../utils/stripeTerminal";
import { createPaymentParamsFromOrder } from "../utils/asyncUtils";
import { clearWorkingOrder } from "../redux/slices/salesSlice";
import { useRouter } from "expo-router";

// Platform-specific imports - keep this pattern
let useStripeTerminal: any;
let StripeTerminalProvider: any;

if (Platform.OS === "web") {
  // Mock for web testing
  useStripeTerminal = () => ({
    discoverReaders: async () => ({ error: null }),
    connectReader: async () => ({ reader: null, error: null }),
    connectedReader: null,
  });
  StripeTerminalProvider = ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  );
} else {
  // Real implementation for production mobile
  const stripeTerminal = require("@stripe/stripe-terminal-react-native");
  useStripeTerminal = stripeTerminal.useStripeTerminal;
  StripeTerminalProvider = stripeTerminal.StripeTerminalProvider;
}

// Inner component that uses the terminal
function PaymentContent() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const workingOrder = useAppSelector((state) => state.sales.workingOrder);
  const locationId = useAppSelector(
    (state) => state.restaurant.SelectedLocation?.location_id
  );
  const franchiseId = useAppSelector(
    (state) => state.restaurant.SelectedLocation?.franchise_id
  );
  const [isProcessing, setIsProcessing] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<string>(
    "Initializing SDK..."
  );
  const [discoveredReaders, setDiscoveredReaders] = useState<any[]>([]);
  const [isSDKInitialized, setIsSDKInitialized] = useState(false);

  // ✅ Get initialize function from useStripeTerminal
  const { initialize, discoverReaders, connectBluetoothReader, terminal } =
    useStripeTerminal({
      onUpdateDiscoveredReaders: (readers: any) => {
        console.log("Discovered readers:", readers);
        setDiscoveredReaders(readers);

        if (readers && readers.length > 0) {
          connectToReader(readers[0]);
        } else {
          setConnectionStatus("No readers found");
        }
      },
      onDidChangeConnectionStatus: (status: any) => {
        console.log("Connection status changed:", status);
        switch (status) {
          case "discovering":
            setConnectionStatus("Discovering readers...");
            break;
          case "connecting":
            setConnectionStatus("Connecting to reader...");
            break;
          case "connected":
            setConnectionStatus("Connected to reader");
            break;
          case "notConnected":
            setConnectionStatus("Not connected");
            break;
          default:
            setConnectionStatus(`Status: ${status}`);
        }
      },
    });

  // ✅ CRITICAL: Initialize the SDK explicitly
  useEffect(() => {
    if (Platform.OS === "web") {
      setConnectionStatus("Web platform - Card payment simulation");
      setIsSDKInitialized(true);
    } else {
      initializeSDK();
    }
  }, []);

  // ✅ Separate initialization function
  const initializeSDK = async () => {
    try {
      console.log("🔧 Initializing Stripe Terminal SDK...");
      setConnectionStatus("Initializing SDK...");

      const { error } = await initialize();

      if (error) {
        console.error("❌ SDK initialization error:", error);
        setConnectionStatus(`Initialization error: ${error.message}`);
        return;
      }

      console.log("✅ Stripe Terminal SDK initialized successfully");
      setIsSDKInitialized(true);
      setConnectionStatus("SDK Ready - Click Refresh to discover readers");
    } catch (error) {
      console.error("💥 SDK initialization exception:", error);
      setConnectionStatus("Failed to initialize SDK");
    }
  };

  // ✅ Updated discoverReaders function
  const handleDiscoverReaders = async () => {
    if (Platform.OS === "web") {
      setConnectionStatus("Web platform - Card payment simulation");
      return;
    }

    // Check if SDK is initialized
    if (!isSDKInitialized) {
      console.error("❌ SDK not initialized yet");
      setConnectionStatus("Please wait for SDK initialization");
      return;
    }

    try {
      console.log("🔍 Starting reader discovery...");
      setConnectionStatus("Discovering readers...");

      const { error } = await discoverReaders({
        discoveryMethod: "bluetoothScan",
        simulated: false,
      });

      if (error) {
        console.error("❌ Discovery error details:", {
          code: error.code,
          message: error.message,
          type: error.type,
        });
        setConnectionStatus(`Discovery error: ${error.message}`);
        return;
      }

      console.log("✅ Discovery initiated successfully");
    } catch (error) {
      console.error("💥 Discovery exception:", error);
      setConnectionStatus(
        `Failed to discover readers: ${error || "Unknown error"}`
      );
    }
  };

  // ✅ Updated connectToReader function
  const connectToReader = async (reader: any) => {
    if (Platform.OS === "web") {
      setConnectionStatus("Web platform - Card payment simulation");
      return;
    }

    try {
      setConnectionStatus("Connecting to reader...");

      const { reader: connectedReader, error } = await connectBluetoothReader({
        reader: reader,
        locationId: reader.locationId || "tml_test_location",
        autoReconnectOnUnexpectedDisconnect: true,
      });

      if (error) {
        setConnectionStatus(`Connection error: ${error.message}`);
        console.error("Connection error:", error);
        return;
      }

      setConnectionStatus(`Connected to ${connectedReader?.label || "reader"}`);
    } catch (error) {
      setConnectionStatus("Failed to connect to reader");
      console.error("Connection error:", error);
    }
  };

  async function handlePayment() {
    if (!workingOrder.items.length) {
      Alert.alert("Error", "No items in order");
      return;
    }

    setIsProcessing(true);
    try {
      if (Platform.OS === "web") {
        // Simulate payment processing for web
        await new Promise((resolve) => setTimeout(resolve, 2000));

        Alert.alert(
          "Success",
          "Payment completed successfully! (Web simulation)",
          [
            {
              text: "OK",
              onPress: () => {
                // Clear the working order and navigate back
                dispatch(clearWorkingOrder());
                router.back();
              },
            },
          ]
        );
      } else {
        if (!locationId || !franchiseId) {
          Alert.alert("Error", "Location or franchise not found");
          return;
        }

        // 2. Process payment through Stripe Terminal
        const result = await processPayment(
          workingOrder,
          locationId,
          franchiseId,
          terminal
        );

        if (result.success) {
          Alert.alert("Success", "Payment completed successfully!", [
            {
              text: "OK",
              onPress: () => {
                // Clear the working order and navigate back
                dispatch(clearWorkingOrder());
                router.back();
              },
            },
          ]);
        } else {
          Alert.alert(
            "Payment Failed",
            result.error || "Unknown error occurred"
          );
        }
      }
    } catch (error) {
      Alert.alert("Error", `Payment failed: ${error}`);
    } finally {
      setIsProcessing(false);
    }
  }

  const orderTotal = workingOrder.items.reduce((sum, item) => {
    const modPrice = (item.modifications || []).reduce(
      (modSum, mod) => modSum + mod.price,
      0
    );
    return sum + (item.price + modPrice) * item.quantity;
  }, 0);

  return (
    <View className="flex-1 bg-gray-50 p-6">
      <Text className="text-2xl font-bold text-center mb-6">Payment</Text>

      {/* Platform indicator */}
      {Platform.OS === "web" && (
        <View className="bg-yellow-100 p-3 rounded-lg mb-4">
          <Text className="text-yellow-800 text-center">
            Running on web - Using payment simulation
          </Text>
        </View>
      )}

      {/* Connection Status */}
      <View className="bg-white p-4 rounded-lg mb-6">
        <Text className="text-lg font-semibold mb-2">Reader Status</Text>
        <Text className="text-gray-700">{connectionStatus}</Text>
        {Platform.OS !== "web" && (
          <TouchableOpacity
            onPress={handleDiscoverReaders}
            disabled={!isSDKInitialized}
            className={`p-2 rounded mt-2 ${
              isSDKInitialized ? "bg-blue-500" : "bg-gray-400"
            }`}
          >
            <Text className="text-white text-center">
              {isSDKInitialized ? "Refresh Readers" : "Initializing SDK..."}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Order Summary */}
      <View className="bg-white p-4 rounded-lg mb-6">
        <Text className="text-lg font-semibold mb-2">Order Summary</Text>
        <Text className="text-gray-700">
          Customer: {workingOrder.name || "No name"}
        </Text>
        <Text className="text-gray-700">
          Items: {workingOrder.items.length}
        </Text>
        <Text className="text-xl font-bold mt-2">
          Total: ${orderTotal.toFixed(2)}
        </Text>
      </View>

      {/* Payment Button */}
      <TouchableOpacity
        onPress={handlePayment}
        disabled={
          isProcessing ||
          (Platform.OS !== "web" && !connectionStatus.includes("Connected"))
        }
        className={`p-4 rounded-lg ${
          isProcessing ||
          (Platform.OS !== "web" && !connectionStatus.includes("Connected"))
            ? "bg-gray-400"
            : "bg-green-500"
        }`}
      >
        <Text className="text-white text-center text-lg font-bold">
          {isProcessing ? "Processing..." : `Charge $${orderTotal.toFixed(2)}`}
        </Text>
      </TouchableOpacity>

      {/* Cancel Button */}
      <TouchableOpacity
        onPress={() => router.back()}
        className="bg-gray-500 p-4 rounded-lg mt-4"
      >
        <Text className="text-white text-center text-lg">Cancel</Text>
      </TouchableOpacity>
    </View>
  );
}

// Main component wrapped with StripeTerminalProvider
function PaymentScreen() {
  if (Platform.OS === "web") {
    // For web, don't wrap with StripeTerminalProvider
    return <PaymentContent />;
  }

  return (
    <StripeTerminalProvider tokenProvider={fetchConnectionToken}>
      <PaymentContent />
    </StripeTerminalProvider>
  );
}

export default PaymentScreen;
