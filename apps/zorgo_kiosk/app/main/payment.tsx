import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Alert,
  Platform,
  ScrollView,
} from "react-native";
import { useAppSelector, useAppDispatch } from "../redux/store";
import { createPaymentParamsFromOrder } from "../utils/asyncUtils";
import {
  clearWorkingOrder,
  requestBluetoothPermissions,
  initializeSDK,
  discoverReaders,
  stopDiscovery,
  connectToReader,
  handlePayment,
  completeSimulatedPayment,
  createConnectionToken,
} from "../redux/slices/salesSlice";
import { useRouter } from "expo-router";

// Platform-specific imports
let useStripeTerminal: any;
let StripeTerminalProvider: any;

if (Platform.OS === "web") {
  useStripeTerminal = () => ({
    initialize: async () => ({ error: null }),
    discoverReaders: async () => ({ error: null }),
    connectReader: async () => ({ reader: null, error: null }),
    connectedReader: null,
    setSimulatedCard: async () => ({ error: null }),
    cancelDiscovering: async () => ({ error: null }),
  });
  StripeTerminalProvider = ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  );
} else {
  const stripeTerminal = require("@stripe/stripe-terminal-react-native");
  useStripeTerminal = stripeTerminal.useStripeTerminal;
  StripeTerminalProvider = stripeTerminal.StripeTerminalProvider;
}

const TEST_CARDS = [
  { number: "4242424242424242", name: "Visa Success", method: "visa" },
  {
    number: "4000000000000002",
    name: "Card Declined",
    method: "charge_declined",
  },
  {
    number: "4000000000009995",
    name: "Insufficient Funds",
    method: "charge_declined_insufficient_funds",
  },
  {
    number: "4000000000000069",
    name: "Expired Card",
    method: "charge_declined_expired_card",
  },
  {
    number: "4000000000000119",
    name: "Processing Error",
    method: "charge_declined_processing_error",
  },
];

function PaymentContent() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const workingOrder = useAppSelector((state) => state.sales.workingOrder);
  const selectedLocation = useAppSelector(
    (state) => state.restaurant.SelectedLocation
  );

  // Minimal local state
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedTestCard, setSelectedTestCard] = useState(TEST_CARDS[0]);
  const [simulatedPaymentIntent, setSimulatedPaymentIntent] =
    useState<any>(null);
  const [connectionStatus, setConnectionStatus] = useState<string>(
    Platform.OS === "web"
      ? "Web platform - Ready to discover readers"
      : "Initializing SDK..."
  );
  const [sdkInitialized, setSdkInitialized] = useState(Platform.OS === "web");
  const [error, setError] = useState<string | null>(null);
  const [discoveredReaders, setDiscoveredReaders] = useState<any[]>([]);

  // Get SDK methods
  const {
    initialize,
    discoverReaders: discoverReadersSDK,
    connectReader: connectReaderSDK,
    retrievePaymentIntent,
    collectPaymentMethod,
    confirmPaymentIntent,
    setSimulatedCard,
    cancelDiscovering,
    connectedReader,
  } = useStripeTerminal({
    onUpdateDiscoveredReaders: (readers: any[]) => {
      console.log("Discovered readers:", JSON.stringify(readers, null, 2));
      setDiscoveredReaders(readers || []);
    },
    onDidChangeConnectionStatus: () => {},
  });

  // Auto-initialize on mount
  useEffect(() => {
    if (Platform.OS !== "web") {
      setConnectionStatus("Initializing SDK...");
      setError(null);
      dispatch(requestBluetoothPermissions());
      dispatch(initializeSDK(initialize)).then((result: any) => {
        if (result?.payload?.success) {
          setSdkInitialized(true);
          setConnectionStatus("SDK Ready - You may now discover readers");
        } else {
          setError(result?.payload?.error || "SDK initialization failed");
          setConnectionStatus("SDK initialization failed");
        }
      });
    }
  }, [dispatch, initialize, discoverReadersSDK, cancelDiscovering]);

  // Manual discover readers handler with timeout/cancel
  const handleDiscoverReaders = () => {
    setConnectionStatus("Discovering readers...");
    setError(null);
    setDiscoveredReaders([]);
    dispatch(
      discoverReaders({
        discoverReaders: discoverReadersSDK,
        cancelDiscovering,
        discoveryConfig: { discoveryMethod: "bluetoothScan", simulated: true },
      })
    );
    setTimeout(() => {
      cancelDiscovering().then(() => {
        if (discoveredReaders.length > 0) {
          setConnectionStatus("Discovery complete");
        } else {
          setConnectionStatus("No readers found");
        }
      });
    }, 7000); // 7 seconds
  };

  // Try again handler (re-initialize and re-discover)
  const handleTryAgain = () => {
    setError(null);
    setConnectionStatus("Re-initializing SDK...");
    setSdkInitialized(false);
    dispatch(requestBluetoothPermissions());
    dispatch(initializeSDK(initialize)).then((result: any) => {
      if (result?.payload?.success) {
        setSdkInitialized(true);
        setConnectionStatus("SDK Ready - You may now discover readers");
      } else {
        setError(result?.payload?.error || "SDK initialization failed");
        setConnectionStatus("SDK initialization failed");
      }
    });
  };

  // Connect to a reader
  const handleConnectToReader = (reader: any) => {
    console.log("Reader object received:", JSON.stringify(reader, null, 2));

    if (!reader) {
      setError("No reader selected");
      return;
    }

    setConnectionStatus("Connecting to reader...");
    setError(null);

    // Determine locationId - for simulated readers, use the test location
    let locationIdToUse: string;
    if (reader.simulated) {
      // For simulated readers, use the standard test location
      locationIdToUse = "tml_GDvTkABtlNi9XW";
    } else {
      // For real readers, use the selected location converted to string
      locationIdToUse =
        selectedLocation?.location_id?.toString() || "tml_GDvTkABtlNi9XW";
    }

    console.log(
      "Using locationId:",
      locationIdToUse,
      "for reader:",
      reader.serialNumber || reader.id
    );

    const connectionConfig = {
      reader: reader,
      locationId: locationIdToUse,
      autoReconnectOnUnexpectedDisconnect: true,
    };

    console.log(
      "Connection config:",
      JSON.stringify(connectionConfig, null, 2)
    );

    dispatch(
      connectToReader({
        connectReader: connectReaderSDK,
        connectionConfig,
        scanMode: "bluetoothScan",
      })
    )
      .then((result: any) => {
        console.log("Connection result:", JSON.stringify(result, null, 2));

        if (result?.payload?.reader) {
          const readerName =
            result.payload.reader.label ||
            result.payload.reader.serialNumber ||
            result.payload.reader.id ||
            "reader";
          setConnectionStatus(`Connected to ${readerName}`);
          Alert.alert("Success", `Connected to ${readerName}`);
        } else {
          console.error("Connection failed:", result);
          const errorMsg = result?.payload?.error || "Connection failed";
          setError(errorMsg);
          setConnectionStatus("Connection failed");
        }
      })
      .catch((error) => {
        console.error("Connection exception:", error);
        setError(`Connection error: ${error.message}`);
        setConnectionStatus("Connection failed");
      });
  };

  // Simple handlers
  const handleTestCardSelection = (testCard: (typeof TEST_CARDS)[0]) => {
    setSelectedTestCard(testCard);
    if (Platform.OS !== "web" && setSimulatedCard) {
      setSimulatedCard(testCard.number);
    }
  };

  const handlePaymentAction = () => {
    if (!workingOrder.items.length) {
      Alert.alert("Error", "No items in order");
      return;
    }

    if (!selectedLocation?.location_id) {
      Alert.alert("Error", "No location selected");
      return;
    }

    setIsProcessing(true);

    if (Platform.OS === "web") {
      // Web simulation
      const orderTotal = workingOrder.items.reduce((sum, item) => {
        const modPrice = (item.modifications || []).reduce(
          (modSum, mod) => modSum + mod.price / 100,
          0
        );
        return sum + (item.price + modPrice) * item.quantity;
      }, 0);

      setSimulatedPaymentIntent({
        id: `pi_simulated_${Date.now()}`,
        amount: Math.round(orderTotal * 100),
        testCard: selectedTestCard,
      });
      setIsProcessing(false);
    } else {
      // Real payment
      const paymentParams = createPaymentParamsFromOrder(
        workingOrder,
        selectedLocation.franchise_id || undefined
      );

      dispatch(
        handlePayment({
          retrievePaymentIntent,
          collectPaymentMethod,
          confirmPaymentIntent,
          paymentParams,
          processPayment: require("../utils/stripeTerminal").processPayment,
        })
      ).then((result: any) => {
        setIsProcessing(false);
        if (result?.payload?.success) {
          Alert.alert("Success", "Payment completed!", [
            {
              text: "OK",
              onPress: () => {
                dispatch(clearWorkingOrder());
                router.back();
              },
            },
          ]);
        } else {
          Alert.alert(
            "Payment Failed",
            result?.payload?.error || "Unknown error"
          );
        }
      });
    }
  };

  const handleCompleteSimulatedPayment = () => {
    if (!simulatedPaymentIntent) return;

    dispatch(
      completeSimulatedPayment({ simulatedPaymentIntent, selectedTestCard })
    ).then((result: any) => {
      if (result?.payload?.success) {
        Alert.alert(
          "Success",
          `Payment completed with ${selectedTestCard.name}!`,
          [
            {
              text: "OK",
              onPress: () => {
                dispatch(clearWorkingOrder());
                router.back();
              },
            },
          ]
        );
      } else {
        Alert.alert(
          "Payment Failed",
          result?.payload?.error || "Payment declined"
        );
      }
      setSimulatedPaymentIntent(null);
      setIsProcessing(false);
    });
  };

  const orderTotal = workingOrder.items.reduce((sum, item) => {
    const modPrice = (item.modifications || []).reduce(
      (modSum, mod) => modSum + mod.price / 100,
      0
    );
    return sum + (item.price + modPrice) * item.quantity;
  }, 0);

  return (
    <ScrollView
      className="flex-1 bg-gray-50"
      contentContainerStyle={{ padding: 24 }}
    >
      <Text className="text-2xl font-bold text-center mb-6">Payment</Text>

      {Platform.OS === "web" && (
        <View className="bg-yellow-100 p-3 rounded-lg mb-4 border border-yellow-200">
          <Text className="text-yellow-800 text-center">
            Web simulation mode
          </Text>
        </View>
      )}

      {/* Connection Status */}
      <View className="bg-white p-4 rounded-lg mb-6 border border-gray-200">
        <Text className="text-lg font-semibold mb-2">Reader Status</Text>
        {error ? (
          <>
            <Text className="text-red-600 mb-2">Error: {error}</Text>
            <TouchableOpacity
              onPress={handleTryAgain}
              className="bg-orange-500 p-2 rounded mb-2"
            >
              <Text className="text-white text-center">Try Again</Text>
            </TouchableOpacity>
          </>
        ) : (
          <Text className="text-gray-700 mb-2">{connectionStatus}</Text>
        )}
        <TouchableOpacity
          onPress={handleDiscoverReaders}
          disabled={!sdkInitialized}
          className={`p-2 rounded ${sdkInitialized ? "bg-blue-500" : "bg-gray-400"}`}
        >
          <Text className="text-white text-center">Discover Readers</Text>
        </TouchableOpacity>
        {/* Show discovered readers */}
        {discoveredReaders.length > 0 && (
          <View className="mt-3">
            <Text className="text-sm font-semibold text-gray-600 mb-2">
              Discovered Readers ({discoveredReaders.length}):
            </Text>
            {discoveredReaders.map((reader, index) => {
              const readerName =
                reader.label ||
                reader.id ||
                reader.serialNumber ||
                `Simulated Reader ${index + 1}`;
              const readerSerial = reader.serialNumber || "Simulated";
              const readerId = reader.id || `sim_${index}`;
              const locationInfo = reader.simulated
                ? `Simulated (${reader.location?.id || "tml_GDvTkABtlNi9XW"})`
                : `Real (${reader.locationId || "Unknown"})`;

              return (
                <TouchableOpacity
                  key={index}
                  onPress={() => handleConnectToReader(reader)}
                  className="p-2 bg-gray-100 rounded mb-1 border border-gray-200"
                >
                  <Text className="text-sm text-gray-700 font-medium">
                    {readerName}
                    {reader.simulated && (
                      <Text className="text-blue-600"> (Simulated)</Text>
                    )}
                  </Text>
                  <Text className="text-xs text-gray-500">
                    Serial: {readerSerial} | ID: {readerId}
                  </Text>
                  <Text className="text-xs text-gray-500">
                    Location: {locationInfo}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
        {connectedReader && (
          <View className="mt-3 p-2 bg-green-100 rounded border border-green-200">
            <Text className="text-sm text-green-800">
              ✅ Connected to: {connectedReader.label || connectedReader.id}
            </Text>
          </View>
        )}
      </View>

      {/* Test Card Selection */}
      <View className="bg-white p-4 rounded-lg mb-6 border border-gray-200">
        <Text className="text-lg font-semibold mb-2">Test Card Selection</Text>
        <Text className="text-sm text-gray-600 mb-3">
          Selected: {selectedTestCard.name}
        </Text>
        <View className="flex-row flex-wrap gap-2">
          {TEST_CARDS.map((card) => (
            <TouchableOpacity
              key={card.number}
              onPress={() => handleTestCardSelection(card)}
              className={`p-2 rounded-lg border ${
                selectedTestCard.number === card.number
                  ? "bg-blue-100 border-blue-500"
                  : "bg-gray-100 border-gray-300"
              }`}
            >
              <Text
                className={`text-xs ${
                  selectedTestCard.number === card.number
                    ? "text-blue-800"
                    : "text-gray-700"
                }`}
              >
                {card.name}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Order Summary */}
      <View className="bg-white p-4 rounded-lg mb-6 border border-gray-200">
        <Text className="text-lg font-semibold mb-2">Order Summary</Text>
        <Text className="text-gray-700">
          {/* Kiosk orders may not have customer info, so just show item count */}
          Items: {workingOrder.items.length}
        </Text>
        <Text className="text-xl font-bold mt-2">
          Total: ${orderTotal.toFixed(2)}
        </Text>
      </View>

      {/* Payment Buttons */}
      {!simulatedPaymentIntent ? (
        <TouchableOpacity
          onPress={handlePaymentAction}
          disabled={isProcessing || (Platform.OS !== "web" && !connectedReader)}
          className={`p-4 rounded-lg ${
            isProcessing || (Platform.OS !== "web" && !connectedReader)
              ? "bg-gray-400"
              : "bg-green-500"
          }`}
        >
          <Text className="text-white text-center text-lg font-bold">
            {isProcessing
              ? "Processing..."
              : `Charge $${orderTotal.toFixed(2)}`}
          </Text>
        </TouchableOpacity>
      ) : (
        <TouchableOpacity
          onPress={handleCompleteSimulatedPayment}
          disabled={isProcessing}
          className={`p-4 rounded-lg ${isProcessing ? "bg-gray-400" : "bg-purple-500"}`}
        >
          <Text className="text-white text-center text-lg font-bold">
            {isProcessing ? "Processing..." : "Complete Payment"}
          </Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity
        onPress={() => router.back()}
        className="bg-gray-500 p-4 rounded-lg mt-4"
      >
        <Text className="text-white text-center text-lg">Cancel</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function PaymentScreen() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const selectedLocation = useAppSelector(
    (state) => state.restaurant.SelectedLocation
  );

  if (Platform.OS === "web") {
    return <PaymentContent />;
  }

  if (!selectedLocation?.location_id) {
    return (
      <View className="flex-1 bg-gray-50 p-6">
        <Text className="text-xl text-red-600 text-center">
          Error: No location selected
        </Text>
        <TouchableOpacity
          onPress={() => router.back()}
          className="mt-4 bg-gray-500 p-4 rounded-lg"
        >
          <Text className="text-white text-center text-lg">Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const tokenProvider = async () => {
    const result = await dispatch(
      createConnectionToken(selectedLocation.location_id)
    );
    if (result.type.endsWith("/fulfilled")) {
      return result.payload;
    }
    throw new Error(
      (result.payload as string) || "Failed to create connection token"
    );
  };

  return (
    <StripeTerminalProvider tokenProvider={tokenProvider}>
      <PaymentContent />
    </StripeTerminalProvider>
  );
}

export default PaymentScreen;
