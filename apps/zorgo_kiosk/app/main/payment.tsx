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
import { setConnectedReader } from "../redux/slices/salesSlice";

// --- Simulated Mode Toggle ---
// Set this to true for debugging simulated payments
const SIMULATED_MODE = true;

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

  const [paymentStatus, setPaymentStatus] = useState<
    "idle" | "processing" | "success" | "failure"
  >("idle");
  const [connectStage, setConnectStage] = useState<
    "idle" | "initializing" | "discovering" | "connecting" | "connected" | "error"
  >("idle");
  const [connectError, setConnectError] = useState<string | null>(null);
  const [paymentIntentReady, setPaymentIntentReady] = useState<boolean>(false);
  const animValue = useRef(new Animated.Value(0)).current;
  const initAttemptedRef = useRef(false);
  const discoveryTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Use event-driven approach like the working hook
  const sdk = useStripeTerminal({
    onUpdateDiscoveredReaders: (readers: any[]) => {
      console.log("[UI] Readers discovered:", readers.length);
      if (readers && readers.length > 0 && !connectedReader && isMountedRef.current) {
        // Prioritize stripeM2 readers over others
        const preferredReader = readers.find(reader => reader.deviceType === "stripeM2") || readers[0];
        console.log("[UI] Auto-connecting to preferred reader:", preferredReader?.deviceType);
        setConnectStage("connecting");
        connectToReader(preferredReader);
      }
    },
    onDidChangeConnectionStatus: (status: any) => {
      console.log("[UI] Connection status changed:", status?.status);
    },
  });

  const { initialize, isInitialized, discoverReaders, connectReader, cancelDiscovering } = sdk as any;

  // Initialize SDK when component mounts
  useEffect(() => {
    const initializeSDK = async () => {
      if (!selectedLocation?.location_id || initAttemptedRef.current) return;
      
      initAttemptedRef.current = true;
      setConnectStage("initializing");
      
      try {
        console.log("[UI] Initializing SDK...");
        const initResult = await initialize();
        if (initResult?.error) {
          throw new Error(initResult.error.message || "SDK initialization failed");
        }
        console.log("[UI] SDK initialized successfully");
      } catch (error: any) {
        console.error("[UI] SDK initialization failed:", error);
        setConnectStage("error");
        setConnectError(error.message || "SDK initialization failed");
      }
    };

    if (Platform.OS !== "web") {
      initializeSDK();
    }
  }, [selectedLocation?.location_id, initialize]);

  // Start discovery when SDK is ready
  useEffect(() => {
    if (!isInitialized || !selectedLocation?.location_id || connectedReader) return;
    
    console.log("[UI] Starting reader discovery...");
    setConnectStage("discovering");
    
    discoverReaders({
      discoveryMethod: "bluetoothScan",
      simulated: true,
    });

    // Set timeout to stop discovery
    discoveryTimeoutRef.current = setTimeout(() => {
      if (isMountedRef.current && !connectedReader) {
        console.log("[UI] Discovery timeout - stopping discovery");
        cancelDiscovering().catch(() => {});
        setConnectStage("error");
        setConnectError("No readers found");
      }
    }, 10000);

    return () => {
      if (discoveryTimeoutRef.current) {
        clearTimeout(discoveryTimeoutRef.current);
        discoveryTimeoutRef.current = null;
      }
    };
  }, [isInitialized, selectedLocation?.location_id, connectedReader, discoverReaders, cancelDiscovering]);

  // Connect to a discovered reader
  const connectToReader = async (reader: any) => {
    try {
      console.log("[UI] Connecting to reader:", reader?.deviceType);
      
      const locationId = reader?.simulated 
        ? "tml_GDvTkABtlNi9XW" // Simulated location ID
        : String(selectedLocation?.location_id || "");

      const result = await connectReader({
        reader,
        locationId,
        autoReconnectOnUnexpectedDisconnect: true,
      }, "bluetoothScan");

      if (result?.error) {
        throw new Error(result.error.message || "Connection failed");
      }

      if (!isMountedRef.current) return;

      // Update Redux state
      dispatch(setConnectedReader(result.reader));
      setConnectStage("connected");
      setConnectError(null);
      
      // Clear discovery timeout
      if (discoveryTimeoutRef.current) {
        clearTimeout(discoveryTimeoutRef.current);
        discoveryTimeoutRef.current = null;
      }

      console.log("[UI] Reader connected successfully");
      
    } catch (error: any) {
      if (!isMountedRef.current) return;
      console.error("[UI] Reader connection failed:", error);
      setConnectStage("error");
      setConnectError(error.message || "Connection failed");
    }
  };

  useFocusEffect(
    React.useCallback(() => {
      setPaymentStatus("idle");
      animValue.setValue(0);
      return () => {};
    }, [animValue])
  );

  // Component lifecycle management
  useEffect(() => {
    isMountedRef.current = true;
    
    return () => {
      isMountedRef.current = false;
      initAttemptedRef.current = false;
      
      // Clean up discovery timeout
      if (discoveryTimeoutRef.current) {
        clearTimeout(discoveryTimeoutRef.current);
        discoveryTimeoutRef.current = null;
      }
      
      // Cancel discovery if initialized
      if (isInitialized && cancelDiscovering) {
        cancelDiscovering().catch(() => {
          // Ignore cleanup errors
        });
      }
    };
  }, []); // Empty dependency array - run once

  useEffect(() => {
    if (connectedReader && paymentStatus === "idle" && !SIMULATED_MODE) {
      handlePaymentAction();
    } else if (connectedReader && SIMULATED_MODE) {
      // In simulated mode, prepare payment intent but don't auto-process
      preparePaymentIntent();
    }
  }, [connectedReader, paymentStatus]);

  // Retry connection
  const retryConnection = () => {
    setConnectStage("idle");
    setConnectError(null);
    initAttemptedRef.current = false;
    
    // Clear any existing timeout
    if (discoveryTimeoutRef.current) {
      clearTimeout(discoveryTimeoutRef.current);
      discoveryTimeoutRef.current = null;
    }
    
    // The useEffect hooks will handle reinitialization automatically
  };

  const preparePaymentIntent = async () => {
    if (!workingOrder.items.length || !selectedLocation?.location_id) {
      console.log("[UI] Cannot prepare payment intent: missing items or location");
      return;
    }

    console.log("[UI] Preparing payment intent for simulated mode...");
    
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

    try {
      // Create payment intent but don't process it
      const result: any = await dispatch(
        handlePayment({ ...sdk, paymentParams, prepareOnly: true })
      );
      
      if (result?.payload?.success || result?.payload?.paymentIntent) {
        console.log("[UI] Payment intent prepared successfully");
        setPaymentIntentReady(true);
      } else {
        console.error("[UI] Failed to prepare payment intent:", result);
      }
    } catch (error) {
      console.error("[UI] Error preparing payment intent:", error);
    }
  };

  const simulatePaymentSuccess = async () => {
    if (!paymentIntentReady || !connectedReader) {
      console.log("[UI] Cannot simulate payment: not ready");
      return;
    }

    console.log("[UI] Simulating payment success...");
    setPaymentStatus("processing");

    try {
      // Set a simulated card for success
      await sdk.setSimulatedCard("4242424242424242");
      console.log("[UI] Simulated card set successfully");

      // Process the payment
      const paymentParams = {
        cart: { items: workingOrder.items },
        time: Date.now(),
        locationId: selectedLocation!.location_id.toString(),
        franchiseId: selectedLocation!.franchise_id || 1,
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
        console.log("[UI] Simulated payment completed successfully");
        runAnimationAndNavigate("success");
      } else {
        console.error("[UI] Simulated payment failed:", result);
        runAnimationAndNavigate("failure");
      }
    } catch (error) {
      console.error("[UI] Error during simulated payment:", error);
      if (isMountedRef.current) {
        runAnimationAndNavigate("failure");
      }
    }
  };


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
        {connectStage === "initializing" && (
          <Text className="text-blue-600">Initializing payment terminal...</Text>
        )}
        {connectStage === "discovering" && (
          <Text className="text-blue-600">Discovering readers...</Text>
        )}
        {connectStage === "connecting" && (
          <Text className="text-blue-600">Connecting to readers...</Text>
        )}
        {connectStage === "connected" && !SIMULATED_MODE && (
          <Text className="text-green-700 font-semibold">Reader connected</Text>
        )}
        {connectStage === "connected" && SIMULATED_MODE && (
          <Text className="text-green-700 font-semibold">
            Reader connected • Simulated Mode
          </Text>
        )}
        {connectStage === "error" && (
          <>
            <Text className="text-red-600 mb-2">
              {connectError === "NO_READERS_FOUND"
                ? "No readers found."
                : connectError === "DISCOVERY_TIMEOUT"
                ? "Discovery timed out. Please try again."
                : connectError === "SDK initialization failed"
                ? "Failed to initialize payment terminal."
                : "Failed to connect to reader."}
            </Text>
            <TouchableOpacity
              onPress={retryConnection}
              className="bg-blue-600 px-4 py-2 rounded-lg"
            >
              <Text className="text-white font-semibold">Retry Connection</Text>
            </TouchableOpacity>
          </>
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
        {SIMULATED_MODE && connectStage === "connected" && paymentStatus === "idle" && (
          <TouchableOpacity
            onPress={simulatePaymentSuccess}
            className={`p-4 rounded-lg mb-4 ${
              paymentIntentReady ? "bg-purple-600" : "bg-gray-400"
            }`}
            disabled={!paymentIntentReady}
          >
            <Text className="text-white text-center text-lg font-bold">
              {paymentIntentReady ? "Simulate Payment" : "Preparing Payment..."}
            </Text>
          </TouchableOpacity>
        )}
        {paymentStatus === "failure" && (
          <TouchableOpacity
            onPress={SIMULATED_MODE ? simulatePaymentSuccess : handlePaymentAction}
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

  // --- Connection Token Provider --------------------------------------------------
  // Cache the most recent successful token to prevent unnecessary requests.
  // Stripe tokens are valid for 24 hours so it's safe to reuse the same secret
  // for the lifetime of this screen.
  const cachedTokenRef = React.useRef<string | null>(null);
  const tokenAttemptRef = React.useRef(0);

  const tokenProvider = React.useCallback(async () => {
    // Return cached token when available
    if (cachedTokenRef.current) {
      return cachedTokenRef.current;
    }

    // Guard against excessive retries – the SDK will keep retrying if we throw.
    if (tokenAttemptRef.current >= 3) {
      throw new Error("Connection token attempts exceeded");
    }

    tokenAttemptRef.current += 1;

    const result = await dispatch(
      createConnectionToken(selectedLocation.location_id!)
    );

    if (result.type.endsWith("/fulfilled")) {
      cachedTokenRef.current = result.payload as string;
      return cachedTokenRef.current;
    }

    // After 3 failed attempts alert the user once
    if (tokenAttemptRef.current === 3) {
      Alert.alert(
        "Payment Error",
        "Unable to initialize the payment terminal. Please try again later."
      );
    }

    throw new Error("Failed to create connection token");
  }, [dispatch, selectedLocation.location_id]);

  return (
    <StripeTerminalProvider tokenProvider={tokenProvider}>
      <PaymentContent />
    </StripeTerminalProvider>
  );
}

export default PaymentScreen;
