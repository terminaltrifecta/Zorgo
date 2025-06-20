import React, { useState, useRef, useEffect } from "react";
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
  createConnectionToken,
  selectOrderTotal,
  selectConnectedReader,
  selectConnectionError,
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
});

if (Platform.OS !== "web") {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  useStripeTerminalLight =
    require("@stripe/stripe-terminal-react-native").useStripeTerminal;
}

function PaymentContent() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const isMountedRef = useRef(true);

  // Early access to location (needed for reader hook)
  const selectedLocation = useAppSelector(
    (state) => state.restaurant.SelectedLocation
  );

  // Stripe Terminal flow (encapsulated)
  const { connectionStatus, restartFlow } = useStripeTerminalFlow(
    selectedLocation?.location_id
  );

  // Get state directly from Redux
  const connectedReader = useAppSelector(selectConnectedReader);
  const connectionError = useAppSelector(selectConnectionError);

  // Stripe methods for payment collection
  const {
    retrievePaymentIntent: sdkRetrievePaymentIntent,
    collectPaymentMethod: sdkCollectPaymentMethod,
    confirmPaymentIntent: sdkConfirmPaymentIntent,
  } = useStripeTerminalLight({});

  // Redux selectors
  const workingOrder = useAppSelector((state) => state.sales.workingOrder);
  const orderTotal = useAppSelector(selectOrderTotal);

  // Local state
  const [isProcessing, setIsProcessing] = useState(false);

  // Track component mount status to avoid state updates on unmounted component
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Navigate to the new Order Complete screen once payment is confirmed
  const handlePaymentSuccess = () => {
    if (!isMountedRef.current) return;

    // Clear order BEFORE navigation to prevent hooks error
    dispatch(clearWorkingOrder());
    router.replace("/main/order-complete");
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
      Alert.alert(
        "Unsupported",
        "Payments can only be processed on the connected kiosk device."
      );
      setIsProcessing(false);
      return;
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
          handlePaymentSuccess();
        } else {
          Alert.alert(
            "Payment Failed",
            result?.payload?.error || "Unknown error"
          );
        }
      });
    }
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
        {connectionStatus === "Error" || connectionError ? (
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
          <Text className="text-gray-700 mb-2">{connectionStatus}</Text>
        )}
        {/* Reader discovery UI hidden for production readiness */}
        {connectedReader && (
          <View className="mt-3 p-2 bg-green-100 rounded border border-green-200">
            <Text className="text-sm text-green-800">Connected ✓</Text>
          </View>
        )}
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
      <TouchableOpacity
        onPress={handlePaymentAction}
        disabled={isProcessing || (Platform.OS !== "web" && !connectedReader)}
        className={`p-4 rounded-lg mb-4 ${
          isProcessing || (Platform.OS !== "web" && !connectedReader)
            ? "bg-gray-400"
            : "bg-green-500"
        }`}
      >
        <Text className="text-white text-center text-lg font-bold">
          {isProcessing ? "Processing..." : `Charge $${orderTotal.toFixed(2)}`}
        </Text>
      </TouchableOpacity>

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
