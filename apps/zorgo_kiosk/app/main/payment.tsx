import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Alert,
  Platform,
  ScrollView,
  Animated,
  ActivityIndicator,
} from "react-native";
import { useAppSelector, useAppDispatch } from "../redux/store";
import { createPaymentParamsFromOrder } from "../utils/asyncUtils";
import {
  clearWorkingOrder,
  handlePayment,
  createConnectionToken,
  selectOrderTotal,
  selectConnectedReader,
} from "../redux/slices/salesSlice";
import { useRouter } from "expo-router";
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

// Stripe Terminal React Native hook (web shim when on web)
let useStripeTerminalRW: any = () => ({
  // payment methods
  retrievePaymentIntent: async () => ({ error: "web" }),
  collectPaymentMethod: async () => ({ error: "web" }),
  confirmPaymentIntent: async () => ({ error: "web" }),

  // connection methods
  initialize: async () => ({ error: "web" }),
  discoverReaders: async () => ({ error: "web" }),
  cancelDiscovering: async () => ({ error: "web" }),
  connectReader: async () => ({ reader: null, error: "web" }),
});

if (Platform.OS !== "web") {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  useStripeTerminalRW =
    require("@stripe/stripe-terminal-react-native").useStripeTerminal;
}

// Centralised reader-connection helper
import { connectToReader as connectReaderCentral } from "../utils/stripeTerminal";

// Redux store (needed for getState callback in helper)
import { store } from "../redux/store";

function PaymentContent() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const isMountedRef = useRef(true);

  // Early access to location (needed for reader hook)
  const selectedLocation = useAppSelector(
    (state) => state.restaurant.SelectedLocation
  );

  // Get state directly from Redux
  const connectedReader = useAppSelector(selectConnectedReader);

  // Initialise Stripe Terminal hook once; provides both payment & connection APIs
  const sdk = useStripeTerminalRW({});

  const {
    retrievePaymentIntent: sdkRetrievePaymentIntent,
    collectPaymentMethod: sdkCollectPaymentMethod,
    confirmPaymentIntent: sdkConfirmPaymentIntent,
    initialize: sdkInitialize,
    discoverReaders: sdkDiscoverReaders,
    cancelDiscovering: sdkCancelDiscovering,
    connectReader: sdkConnectReader,
  } = sdk;

  // Redux selectors
  const workingOrder = useAppSelector((state) => state.sales.workingOrder);
  const orderTotal = useAppSelector(selectOrderTotal);

  // Local state
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<
    "idle" | "processing" | "success" | "failure"
  >("idle");

  // Connection stage tracking for UI feedback
  type ConnectStage = "idle" | "connecting" | "connected" | "error";
  const [connectStage, setConnectStage] = useState<ConnectStage>(
    Platform.OS === "web" ? "connected" : "idle"
  );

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

  // Attempt reader connection on mount/location change
  useEffect(() => {
    if (Platform.OS === "web") return;
    if (!selectedLocation?.location_id) return;

    (async () => {
      setConnectStage("connecting");
      try {
        await connectReaderCentral(
          {
            initialize: sdkInitialize,
            discoverReaders: sdkDiscoverReaders,
            cancelDiscovering: sdkCancelDiscovering,
            connectReader: sdkConnectReader,
          },
          String(selectedLocation.location_id),
          dispatch,
          store.getState
        );
        setConnectStage("connected");
      } catch (err) {
        console.error("Reader connection failed:", err);
        setConnectStage("error");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedLocation?.location_id]);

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
      {/* TOP: Connection status + Order summary */}
      <View className="mb-4 items-center">
        {connectStage === "connecting" && (
          <View className="flex-row items-center">
            <View className="mr-2">
              <ActivityIndicator size="small" color="#2563eb" />
            </View>
            <Text className="text-blue-600">Connecting to reader…</Text>
          </View>
        )}
        {connectStage === "connected" && (
          <View className="flex-row items-center">
            <Ionicons
              name="radio"
              size={20}
              color="#16a34a"
              style={{ marginRight: 8 }}
            />
            <Text className="text-green-700 font-semibold">
              Reader connected
            </Text>
          </View>
        )}
        {connectStage === "error" && (
          <View className="flex-row items-center">
            <Ionicons
              name="alert-circle"
              size={20}
              color="#dc2626"
              style={{ marginRight: 8 }}
            />
            <Text className="text-red-600">Connection failed</Text>
          </View>
        )}
      </View>

      {/* Order summary */}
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
        {connectStage === "error" && (
          <TouchableOpacity
            onPress={() => {
              setConnectStage("connecting");
              // re-trigger connection attempt by calling effect inline
              (async () => {
                try {
                  await connectReaderCentral(
                    {
                      initialize: sdkInitialize,
                      discoverReaders: sdkDiscoverReaders,
                      cancelDiscovering: sdkCancelDiscovering,
                      connectReader: sdkConnectReader,
                    },
                    String(selectedLocation?.location_id ?? ""),
                    dispatch,
                    store.getState
                  );
                  setConnectStage("connected");
                } catch (err) {
                  console.error("Reader reconnection failed:", err);
                  setConnectStage("error");
                }
              })();
            }}
            className="bg-blue-600 p-4 rounded-lg mb-4"
          >
            <Text className="text-white text-center text-lg font-bold">
              Retry Reader Connection
            </Text>
          </TouchableOpacity>
        )}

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
