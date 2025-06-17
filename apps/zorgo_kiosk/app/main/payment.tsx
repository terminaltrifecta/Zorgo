import React, { useEffect, useState, useRef } from "react";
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
  setSdkInitialized,
  setConnectedReader,
  clearConnectedReader,
  setConnectionError,
  selectConnectedReader,
  selectSdkInitialized,
  selectConnectionError,
  selectStripeTerminalState,
  selectOrderTotal,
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
  const isMountedRef = useRef(true);

  // Get Stripe Terminal hooks
  const {
    initialize,
    discoverReaders: sdkDiscoverReaders,
    cancelDiscovering: sdkCancelDiscovering,
    connectReader: sdkConnectReader,
    disconnectReader,
    retrievePaymentIntent: sdkRetrievePaymentIntent,
    collectPaymentMethod: sdkCollectPaymentMethod,
    confirmPaymentIntent: sdkConfirmPaymentIntent,
    setSimulatedCard,
    connectedReader: sdkConnectedReader,
  } = useStripeTerminal({
    onUpdateDiscoveredReaders: (readers: any[]) => {
      console.log("Discovered readers:", JSON.stringify(readers, null, 2));
      if (isMountedRef.current) {
        setDiscoveredReaders(readers || []);
      }
    },
    onDidChangeConnectionStatus: (status: any) => {
      console.log("Connection status changed:", status);
      // Sync SDK connection status with Redux
      if (status?.status === "not_connected" && safeConnectedReader) {
        dispatch(clearConnectedReader());
      } else if (status?.status === "connected" && sdkConnectedReader) {
        dispatch(setConnectedReader(sdkConnectedReader));
      }
    },
  });

  // Redux selectors
  const workingOrder = useAppSelector((state) => state.sales.workingOrder);
  const orderTotal = useAppSelector(selectOrderTotal);
  const selectedLocation = useAppSelector(
    (state) => state.restaurant.SelectedLocation
  );
  const safeStripeTerminalState = useAppSelector(selectStripeTerminalState);
  const safeSdkInitialized = useAppSelector(selectSdkInitialized);
  const safeConnectedReader = useAppSelector(selectConnectedReader);
  const safeConnectionError = useAppSelector(selectConnectionError);

  // Debug logging
  useEffect(() => {
    console.log("🔍 PaymentContent mounted/updated");
    console.log("🔍 Redux state - safeSdkInitialized:", safeSdkInitialized);
    console.log("🔍 Redux state - safeConnectedReader:", safeConnectedReader);
    console.log("🔍 Redux state - safeConnectionError:", safeConnectionError);
    console.log(
      "🔍 Redux state - full stripeTerminal:",
      safeStripeTerminalState
    );
    console.log("🔍 workingOrder items:", workingOrder.items.length);
    console.log("🔍 orderTotal:", orderTotal);
    console.log("🔍 Hooks available - initialize:", !!initialize);
    console.log(
      "🔍 Hooks available - discoverReadersSDK:",
      !!sdkDiscoverReaders
    );
    console.log("🔍 Platform.OS:", Platform.OS);
  });

  // Local state
  const [connectionStatus, setConnectionStatus] = useState<string>(
    Platform.OS === "web"
      ? "Web platform - No reader required"
      : "Not connected"
  );
  const [discoveredReaders, setDiscoveredReaders] = useState<any[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedTestCard, setSelectedTestCard] = useState(TEST_CARDS[0]);
  const [simulatedPaymentIntent, setSimulatedPaymentIntent] = useState<
    any | null
  >(null);

  // Cleanup function to handle successful payment completion
  const handlePaymentSuccess = (message: string) => {
    if (!isMountedRef.current) return;

    Alert.alert("Success", message, [
      {
        text: "OK",
        onPress: () => {
          // Clear order BEFORE navigation to prevent hooks error
          dispatch(clearWorkingOrder());
          router.replace("/main/kiosk");
        },
      },
    ]);
  };

  // Auto-initialize on mount
  useEffect(() => {
    isMountedRef.current = true;

    if (Platform.OS !== "web") {
      // Check if SDK is already initialized from Redux state
      if (safeSdkInitialized) {
        setConnectionStatus(
          "SDK already initialized - Ready to discover readers"
        );
        return;
      }

      // Wait for useStripeTerminal hook to be ready (initialize function available)
      if (!initialize) {
        setConnectionStatus("Waiting for Stripe Terminal Provider...");
        return;
      }

      setConnectionStatus("Initializing SDK...");
      dispatch(setConnectionError(""));

      const initializeSequence = async () => {
        try {
          console.log("🔧 Starting SDK initialization sequence...");

          // First request permissions
          const permissionResult = await dispatch(
            requestBluetoothPermissions()
          ).unwrap();
          console.log("🔧 Permission result:", permissionResult);

          if (!permissionResult) {
            throw new Error("Bluetooth permissions denied");
          }

          // Then initialize SDK
          console.log("🔧 Calling SDK initialize...");
          const result = await dispatch(initializeSDK(initialize)).unwrap();
          console.log("🔧 SDK initialize result:", result);

          if (!isMountedRef.current) return;

          if (result?.error) {
            const errorMsg = result.error || "SDK initialization failed";
            console.error("🔧 SDK initialization failed:", errorMsg);
            dispatch(setConnectionError(errorMsg));
            setConnectionStatus("SDK initialization failed");
          } else {
            console.log("🔧 SDK initialization successful!");
            setConnectionStatus("SDK Ready - You may now discover readers");

            // Add a small delay to ensure SDK is fully ready
            setTimeout(() => {
              if (isMountedRef.current) {
                console.log("🔧 SDK fully ready for operations");
              }
            }, 500);
          }
        } catch (error: any) {
          if (!isMountedRef.current) return;

          const errorMsg = error?.message || "SDK initialization failed";
          console.error("🔧 SDK initialization error:", errorMsg);
          dispatch(setConnectionError(errorMsg));
          setConnectionStatus("SDK initialization failed");
        }
      };

      initializeSequence();
    }

    // Cleanup function
    return () => {
      isMountedRef.current = false;
      if (Platform.OS !== "web") {
        sdkCancelDiscovering().catch(console.error);
      }
    };
  }, [dispatch, initialize, sdkCancelDiscovering, safeSdkInitialized]);

  // Manual discover readers handler with timeout/cancel
  const handleDiscoverReaders = () => {
    if (!isMountedRef.current) return;

    console.log("🔍 handleDiscoverReaders called");
    console.log("🔍 safeSdkInitialized:", safeSdkInitialized);
    console.log("🔍 safeConnectedReader:", safeConnectedReader);
    console.log(
      "🔍 discoverReadersSDK function available:",
      !!sdkDiscoverReaders
    );

    // Check if SDK is initialized before attempting discovery
    if (!safeSdkInitialized) {
      console.log("🔍 SDK not initialized - aborting discovery");
      dispatch(
        setConnectionError(
          "SDK not initialized. Please wait for initialization to complete."
        )
      );
      setConnectionStatus("SDK not ready - Please wait for initialization");
      return;
    }

    // Check if there's already a connected reader from initialization
    if (safeConnectedReader) {
      console.log(
        "🔍 Already have a connected reader from initialization:",
        safeConnectedReader.id
      );
      setConnectionStatus("Already connected to reader from initialization");
      return;
    }

    if (!sdkDiscoverReaders) {
      console.log("🔍 discoverReadersSDK function not available");
      dispatch(
        setConnectionError(
          "Discovery function not available - SDK may not be properly initialized."
        )
      );
      setConnectionStatus("Discovery function not available");
      return;
    }

    setConnectionStatus("Discovering readers...");
    dispatch(setConnectionError(""));
    setDiscoveredReaders([]);

    try {
      console.log("🔍 Starting reader discovery...");
      dispatch(
        discoverReaders({
          discoverReaders: sdkDiscoverReaders,
          cancelDiscovering: sdkCancelDiscovering,
          discoveryConfig: {
            discoveryMethod: "bluetoothScan",
            simulated: true,
          },
        })
      );

      setTimeout(() => {
        if (!isMountedRef.current) return;

        sdkCancelDiscovering()
          .then(() => {
            if (!isMountedRef.current) return;

            if (discoveredReaders.length > 0) {
              setConnectionStatus("Discovery complete");
            } else {
              setConnectionStatus("No readers found");
            }
          })
          .catch((error: unknown) => {
            console.error("Error stopping discovery:", error);
            if (isMountedRef.current) {
              setConnectionStatus("Discovery timeout");
            }
          });
      }, 7000); // 7 seconds
    } catch (error: any) {
      console.error("🔍 Error starting discovery:", error);
      dispatch(setConnectionError(`Discovery error: ${error.message}`));
      setConnectionStatus("Discovery failed");
    }
  };

  // Try again handler (re-initialize and re-discover)
  const handleTryAgain = () => {
    if (!isMountedRef.current) return;

    dispatch(setConnectionError(""));
    setConnectionStatus("Re-initializing SDK...");
    dispatch(requestBluetoothPermissions());
    dispatch(initializeSDK(initialize)).then((result: any) => {
      if (!isMountedRef.current) return;

      if (result?.payload?.success) {
        setConnectionStatus("SDK Ready - You may now discover readers");
      } else {
        const errorMsg = result?.payload?.error || "SDK initialization failed";
        dispatch(setConnectionError(errorMsg));
        setConnectionStatus("SDK initialization failed");
      }
    });
  };

  // Connect to a reader
  const handleConnectToReader = (reader: any) => {
    if (!isMountedRef.current) return;

    console.log("Reader object received:", JSON.stringify(reader, null, 2));

    if (!reader) {
      dispatch(setConnectionError("No reader selected"));
      return;
    }

    setConnectionStatus("Connecting to reader...");
    dispatch(setConnectionError(""));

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
        connectReader: sdkConnectReader,
        connectionConfig,
        scanMode: "bluetoothScan",
      })
    )
      .then((result: any) => {
        if (!isMountedRef.current) return;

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
          dispatch(setConnectionError(errorMsg));
          setConnectionStatus("Connection failed");
        }
      })
      .catch((error) => {
        if (!isMountedRef.current) return;

        console.error("Connection exception:", error);
        dispatch(setConnectionError(`Connection error: ${error.message}`));
        setConnectionStatus("Connection failed");
      });
  };

  // Simple handlers
  const handleTestCardSelection = (testCard: (typeof TEST_CARDS)[0]) => {
    if (!isMountedRef.current) return;

    setSelectedTestCard(testCard);
    if (Platform.OS !== "web" && setSimulatedCard) {
      setSimulatedCard(testCard.number);
    }
  };

  const handlePaymentAction = () => {
    if (!isMountedRef.current) return;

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

      if (isMountedRef.current) {
        setSimulatedPaymentIntent({
          id: `pi_simulated_${Date.now()}`,
          amount: Math.round(orderTotal * 100),
          testCard: selectedTestCard,
        });
        setIsProcessing(false);
      }
    } else {
      // Real payment
      const paymentParams = createPaymentParamsFromOrder(
        workingOrder,
        selectedLocation.franchise_id || undefined
      );

      dispatch(
        handlePayment({
          retrievePaymentIntent: sdkRetrievePaymentIntent,
          collectPaymentMethod: sdkCollectPaymentMethod,
          confirmPaymentIntent: sdkConfirmPaymentIntent,
          paymentParams,
          processPayment: require("../utils/stripeTerminal").processPayment,
        })
      ).then((result: any) => {
        if (!isMountedRef.current) return;

        setIsProcessing(false);
        if (result?.payload?.success) {
          handlePaymentSuccess("Payment completed!");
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
    if (!isMountedRef.current || !simulatedPaymentIntent) return;

    dispatch(
      completeSimulatedPayment({ simulatedPaymentIntent, selectedTestCard })
    ).then((result: any) => {
      if (!isMountedRef.current) return;

      if (result?.payload?.success) {
        handlePaymentSuccess(
          `Payment completed with ${selectedTestCard.name}!`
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
        {safeConnectionError ? (
          <>
            <Text className="text-red-600 mb-2">
              Error: {safeConnectionError}
            </Text>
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
          disabled={!safeSdkInitialized}
          className={`p-2 rounded ${safeSdkInitialized ? "bg-blue-500" : "bg-gray-400"}`}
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
        {safeConnectedReader && (
          <View className="mt-3 p-2 bg-green-100 rounded border border-green-200">
            <Text className="text-sm text-green-800">
              ✅ Connected to:{" "}
              {safeConnectedReader.label || safeConnectedReader.id}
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
        <>
          <TouchableOpacity
            onPress={handlePaymentAction}
            disabled={
              isProcessing || (Platform.OS !== "web" && !safeConnectedReader)
            }
            className={`p-4 rounded-lg mb-4 ${
              isProcessing || (Platform.OS !== "web" && !safeConnectedReader)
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

          {/* Debug button to test payment completion flow */}
          <TouchableOpacity
            onPress={() => {
              Alert.alert("Debug", "Simulating payment completion flow!", [
                {
                  text: "OK",
                  onPress: () => {
                    // Clear order BEFORE navigation to prevent hooks error
                    dispatch(clearWorkingOrder());
                    router.replace("/main/kiosk");
                  },
                },
              ]);
            }}
            className="p-4 rounded-lg mb-4 bg-orange-500"
          >
            <Text className="text-white text-center text-lg font-bold">
              🔧 Test Complete Payment Flow (Debug)
            </Text>
          </TouchableOpacity>
        </>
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
