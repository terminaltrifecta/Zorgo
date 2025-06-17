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
  handlePayment,
  completeSimulatedPayment,
  createConnectionToken,
  selectOrderTotal,
} from "../redux/slices/salesSlice";
import { useRouter } from "expo-router";
import { useStripeTerminalFlow } from "../hooks/useStripeTerminalFlow";

// Platform-specific imports
let StripeTerminalProvider: any;
if (Platform.OS !== "web") {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  StripeTerminalProvider =
    require("@stripe/stripe-terminal-react-native").StripeTerminalProvider;
} else {
  StripeTerminalProvider = ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  );
}

// Lightweight access to Stripe payment methods (used after reader connected)
let useStripeTerminalLight: any = () => ({
  retrievePaymentIntent: async () => ({ error: "web" }),
  collectPaymentMethod: async () => ({ error: "web" }),
  confirmPaymentIntent: async () => ({ error: "web" }),
  setSimulatedCard: async () => ({ error: "web" }),
});

if (Platform.OS !== "web") {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  useStripeTerminalLight =
    require("@stripe/stripe-terminal-react-native").useStripeTerminal;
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

  // Early access to location (needed for reader hook)
  const selectedLocation = useAppSelector(
    (state) => state.restaurant.SelectedLocation
  );

  // Stripe Terminal flow (encapsulated)
  const {
    sdkInitialized,
    connectedReader,
    connectionError,
    connectionStatus,
    discoveredReaders,
    connectToReader,
    restartFlow,
  } = useStripeTerminalFlow(selectedLocation?.location_id);

  // Stripe methods for payment collection
  const {
    retrievePaymentIntent: sdkRetrievePaymentIntent,
    collectPaymentMethod: sdkCollectPaymentMethod,
    confirmPaymentIntent: sdkConfirmPaymentIntent,
    setSimulatedCard,
  } = useStripeTerminalLight({});

  // Redux selectors
  const workingOrder = useAppSelector((state) => state.sales.workingOrder);
  const orderTotal = useAppSelector(selectOrderTotal);

  // Local state
  const [connectionStatusUI, setConnectionStatusUI] = useState<string>("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedTestCard, setSelectedTestCard] = useState(TEST_CARDS[0]);
  const [simulatedPaymentIntent, setSimulatedPaymentIntent] = useState<
    any | null
  >(null);

  // track connection status from hook
  useEffect(() => {
    setConnectionStatusUI(connectionStatus);
  }, [connectionStatus]);

  // Cleanup function to handle successful payment completion
  const handlePaymentSuccess = (message: string) => {
    if (!isMountedRef.current) return;

    Alert.alert("Success", message, [
      {
        text: "OK",
        onPress: () => {
          // Clear order BEFORE navigation to prevent hooks error
          dispatch(clearWorkingOrder());
          router.replace("/main/phone-lookup");
        },
      },
    ]);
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

  const handleConnectToReader = connectToReader;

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
        {connectionStatusUI === "Error" || connectionError ? (
          <>
            <Text className="text-red-600 mb-2">Error</Text>
            <TouchableOpacity
              onPress={() => restartFlow()}
              className="bg-orange-500 p-2 rounded"
            >
              <Text className="text-white text-center">Try Again</Text>
            </TouchableOpacity>
          </>
        ) : (
          <Text className="text-gray-700 mb-2">{connectionStatusUI}</Text>
        )}
        {/* Reader discovery UI hidden for production readiness */}
        {connectedReader && (
          <View className="mt-3 p-2 bg-green-100 rounded border border-green-200">
            <Text className="text-sm text-green-800">Connected ✓</Text>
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
              isProcessing || (Platform.OS !== "web" && !connectedReader)
            }
            className={`p-4 rounded-lg mb-4 ${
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

          {/* Debug button to test payment completion flow */}
          <TouchableOpacity
            onPress={() => {
              Alert.alert("Debug", "Simulating payment completion flow!", [
                {
                  text: "OK",
                  onPress: () => {
                    // Clear order BEFORE navigation to prevent hooks error
                    dispatch(clearWorkingOrder());
                    router.replace("/main/phone-lookup");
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
