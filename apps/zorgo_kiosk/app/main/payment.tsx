import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Alert,
  Platform,
  Animated,
} from "react-native";
import { useAppSelector, useAppDispatch } from "../redux/store";
import {
  clearWorkingOrder,
  handlePayment,
  createConnectionToken,
  selectOrderTotal,
  selectConnectedReader,
} from "../redux/slices/salesSlice";
import { useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import {
  StripeTerminalProvider,
  useStripeTerminal,
} from "@stripe/stripe-terminal-react-native";
import { connectToReader as connectReaderCentral } from "../utils/stripeTerminal";
import { store } from "../redux/store";

function PaymentContent() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const isMountedRef = useRef(true);

  const selectedLocation = useAppSelector(
    (state) => state.restaurant.SelectedLocation
  );
  const connectedReader = useAppSelector(selectConnectedReader);
  const workingOrder = useAppSelector((state) => state.sales.workingOrder);
  const orderTotal = useAppSelector(selectOrderTotal);

  const sdk = useStripeTerminal({});
  const [paymentStatus, setPaymentStatus] = useState<
    "idle" | "processing" | "success" | "failure"
  >("idle");
  const [connectStage, setConnectStage] = useState<
    "idle" | "connecting" | "connected" | "error"
  >("idle");
  const animValue = useRef(new Animated.Value(0)).current;

  useFocusEffect(
    React.useCallback(() => {
      setPaymentStatus("idle");
      animValue.setValue(0);
      return () => {};
    }, [animValue])
  );

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (connectedReader && paymentStatus === "idle") {
      handlePaymentAction();
    }
  }, [connectedReader, paymentStatus]);

  useEffect(() => {
    if (!selectedLocation?.location_id) return;
    (async () => {
      setConnectStage("connecting");
      try {
        await connectReaderCentral(
          sdk as any,
          String(selectedLocation.location_id),
          dispatch,
          store.getState
        );
        if (isMountedRef.current) setConnectStage("connected");
      } catch (err) {
        if (isMountedRef.current) setConnectStage("error");
      }
    })();
  }, [selectedLocation?.location_id, dispatch, sdk]);

  const runAnimationAndNavigate = (status: "success" | "failure") => {
    setPaymentStatus(status);
    Animated.timing(animValue, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start(() => {
      if (status === "success") {
        setTimeout(() => {
          if (!isMountedRef.current) return;
          dispatch(clearWorkingOrder());
          router.replace("/main/order-complete");
        }, 800);
      }
    });
  };

  const handlePaymentAction = async () => {
    if (!workingOrder.items.length || !selectedLocation?.location_id) {
      Alert.alert("Error", "Missing order items or location.");
      return;
    }

    setPaymentStatus("processing");

    const paymentParams = {
      cart: { items: workingOrder.items },
      time: Date.now(),
      locationId: selectedLocation.location_id.toString(),
      franchiseId: selectedLocation.franchise_id || 1,
      paymentType: "POS",
      customerInfo: {
        firstName: workingOrder.customer.first_name,
        lastName: workingOrder.customer.last_name,
        email: workingOrder.customer.email,
        phone: workingOrder.customer.phone_number,
      },
    };

    const result: any = await dispatch(
      handlePayment({ ...sdk, paymentParams })
    );

    if (!isMountedRef.current) return;

    if (result?.payload?.success) {
      runAnimationAndNavigate("success");
    } else {
      runAnimationAndNavigate("failure");
    }
  };

  return (
    <View className="flex-1 bg-gray-50 p-6">
      <View className="mb-4 items-center">
        {connectStage === "connecting" && (
          <Text className="text-blue-600">Connecting to reader...</Text>
        )}
        {connectStage === "connected" && (
          <Text className="text-green-700 font-semibold">Reader connected</Text>
        )}
        {connectStage === "error" && (
          <Text className="text-red-600">Connection failed</Text>
        )}
      </View>

      <View>
        <Text className="text-2xl font-bold text-center mb-6">Payment</Text>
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

      <View className="flex-1 items-center justify-center">
        {paymentStatus === "processing" && (
          <Text className="text-2xl">Proceed on reader...</Text>
        )}
        {paymentStatus === "success" && (
          <Animated.View
            style={{ transform: [{ scale: animValue }], opacity: animValue }}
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
            style={{ transform: [{ scale: animValue }], opacity: animValue }}
            className="items-center"
          >
            <Ionicons name="close-circle" size={128} color="#dc2626" />
            <Text className="text-2xl mt-2 text-red-700 font-semibold">
              Payment Failed
            </Text>
          </Animated.View>
        )}
      </View>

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
  const selectedLocation = useAppSelector(
    (state) => state.restaurant.SelectedLocation
  );

  if (Platform.OS === "web") {
    return (
      <View>
        <Text>Payment terminal not available on web.</Text>
      </View>
    );
  }

  if (!selectedLocation?.location_id) {
    return (
      <View>
        <Text>Error: No location selected.</Text>
      </View>
    );
  }

  // Simple retry-limited token provider to avoid infinite error spam
  const tokenAttemptRef = React.useRef(0);
  const tokenProvider = async () => {
    // After 3 attempts, stop trying and surface a clearer error
    if (tokenAttemptRef.current >= 3) {
      throw new Error("Connection token attempts exceeded");
    }

    tokenAttemptRef.current += 1;

    const result = await dispatch(
      createConnectionToken(selectedLocation.location_id!)
    );

    if (result.type.endsWith("/fulfilled")) {
      return result.payload as string;
    }

    // On repeated failures show one alert to the user (once)
    if (tokenAttemptRef.current === 3) {
      Alert.alert(
        "Payment Error",
        "Unable to initialize the payment terminal. Please try again later."
      );
    }

    throw new Error("Failed to create connection token");
  };

  return (
    <StripeTerminalProvider tokenProvider={tokenProvider}>
      <PaymentContent />
    </StripeTerminalProvider>
  );
}

export default PaymentScreen;
