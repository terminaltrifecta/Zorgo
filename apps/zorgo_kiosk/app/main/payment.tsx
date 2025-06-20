import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Alert,
  Platform,
  ScrollView,
  Animated,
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
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";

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
  const [paymentStatus, setPaymentStatus] = useState<
    "idle" | "processing" | "success" | "failure"
  >("idle");

  // Animation value for success / failure icon
  const animValue = useRef(new Animated.Value(0)).current;

  // Reset state each time page is focused
  useFocusEffect(
    React.useCallback(() => {
      setPaymentStatus("idle");
      setIsProcessing(false);
      animValue.setValue(0);
      // On focus return nothing cleanup
      return () => {};
    }, [])
  );

  // Track component mount status to avoid state updates on unmounted component
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Auto-start payment when the reader is connected and we haven't started yet
  useEffect(() => {
    if (
      Platform.OS !== "web" &&
      connectedReader &&
      paymentStatus === "idle" &&
      !isProcessing
    ) {
      handlePaymentAction();
    }
  }, [connectedReader, paymentStatus, isProcessing]);

  const startSuccessAnimationAndNavigate = () => {
    setPaymentStatus("success");

    // Animate checkmark scale
    animValue.setValue(0);
    Animated.timing(animValue, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start(() => {
      // Wait a little, then navigate away
      setTimeout(() => {
        if (!isMountedRef.current) return;
        dispatch(clearWorkingOrder());
        router.replace("/main/order-complete");
      }, 800);
    });
  };

  const handlePaymentSuccess = () => {
    startSuccessAnimationAndNavigate();
  };

  // Failure animation helper
  const startFailureAnimation = () => {
    setPaymentStatus("failure");

    animValue.setValue(0);
    Animated.timing(animValue, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();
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
    setPaymentStatus("processing");

    if (Platform.OS === "web") {
      Alert.alert(
        "Unsupported",
        "Payments can only be processed on the connected kiosk device."
      );
      setIsProcessing(false);
      setPaymentStatus("idle");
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
          startFailureAnimation();
        }
      });
    }
  };

  return (
    <View className="flex-1 bg-gray-50 p-6">
      {/* TOP: Order summary */}
      <View>
        <Text className="text-2xl font-bold text-center mb-6">Payment</Text>

        {/* Display simulation banner on web builds */}
        {Platform.OS === "web" && (
          <View className="bg-yellow-100 p-3 rounded-lg mb-4 border border-yellow-200">
            <Text className="text-yellow-800 text-center">
              Web simulation mode
            </Text>
          </View>
        )}

        <View className="bg-white p-4 rounded-lg border border-gray-200">
          <Text className="text-lg font-semibold mb-2">Order Summary</Text>
          <Text className="text-gray-700">
            Items: {workingOrder.items.length}
          </Text>
          <Text className="text-xl font-bold mt-2">
            Total: ${orderTotal.toFixed(2)}
          </Text>
        </View>
      </View>

      {/* MIDDLE: payment status / animation */}
      <View className="flex-1 items-center justify-center">
        {paymentStatus === "processing" && (
          <Text className="text-2xl">Proceed on reader…</Text>
        )}

        {paymentStatus === "success" && (
          <Animated.View
            style={{
              transform: [
                {
                  scale: animValue.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.3, 1],
                  }),
                },
              ],
              opacity: animValue,
            }}
            className="items-center"
          >
            <Ionicons name="checkmark-circle" size={128} color="#16a34a" />
            <Text className="text-2xl mt-2 text-green-700 font-semibold">
              Payment Successful
            </Text>
          </Animated.View>
        )}

        {paymentStatus === "failure" && (
          <Animated.View
            style={{
              transform: [
                {
                  scale: animValue.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.3, 1],
                  }),
                },
              ],
              opacity: animValue,
            }}
            className="items-center"
          >
            <Ionicons name="close-circle" size={128} color="#dc2626" />
            <Text className="text-2xl mt-2 text-red-700 font-semibold">
              Payment Failed
            </Text>
          </Animated.View>
        )}
      </View>

      {/* BOTTOM: Buttons */}
      <View>
        {paymentStatus === "failure" && (
          <TouchableOpacity
            onPress={handlePaymentAction}
            className="bg-red-600 p-4 rounded-lg mb-4"
          >
            <Text className="text-white text-center text-lg font-bold">
              Try Again
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          onPress={() => router.back()}
          className="bg-gray-500 p-4 rounded-lg"
        >
          <Text className="text-white text-center text-lg">Cancel</Text>
        </TouchableOpacity>
      </View>
    </View>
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
