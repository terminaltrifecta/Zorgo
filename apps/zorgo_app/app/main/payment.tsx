import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Alert,
  Platform,
  ScrollView,
  PermissionsAndroid,
  Linking,
} from "react-native";
import { useAppSelector, useAppDispatch, store } from "../redux/store";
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
    setSimulatedCard: async () => ({ error: null }),
    cancelDiscovering: async () => ({ error: null }),
    initialize: async () => ({ error: null }),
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

// Test card configurations based on Stripe Terminal documentation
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

// Permission handling functions
const requestBluetoothPermissions = async (): Promise<boolean> => {
  if (Platform.OS === "web") {
    return true; // Web doesn't need explicit permissions
  }

  if (Platform.OS === "android") {
    try {
      // Android 12+ requires different permissions
      const androidVersion = parseInt(Platform.constants.Release as string, 10);
      console.log(`📱 Android version: ${androidVersion}`);

      let permissionsToRequest: any[] = [];

      if (androidVersion >= 12) {
        // Android 12+ (API 31+) permissions
        permissionsToRequest = [
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        ];
      } else {
        // Pre-Android 12 permissions
        permissionsToRequest = [
          PermissionsAndroid.PERMISSIONS.BLUETOOTH,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_ADMIN,
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
        ];
      }

      console.log(`🔐 Requesting permissions:`, permissionsToRequest);

      const results =
        await PermissionsAndroid.requestMultiple(permissionsToRequest);

      console.log(`📋 Permission results:`, results);

      // Check if all permissions were granted
      const allGranted = Object.values(results).every(
        (result) => result === PermissionsAndroid.RESULTS.GRANTED
      );

      if (!allGranted) {
        const deniedPermissions = Object.entries(results)
          .filter(([, result]) => result !== PermissionsAndroid.RESULTS.GRANTED)
          .map(([permission]) => permission);

        console.log(`❌ Denied permissions:`, deniedPermissions);

        Alert.alert(
          "Permissions Required",
          `The following permissions are required for Stripe Terminal:\n\n${deniedPermissions.join("\n")}\n\nPlease grant these permissions and try again.`,
          [
            { text: "Cancel", style: "cancel" },
            { text: "Open Settings", onPress: () => Linking.openSettings() },
          ]
        );
        return false;
      }

      console.log("✅ All Android permissions granted");
      return true;
    } catch (error) {
      console.error("❌ Error requesting Android permissions:", error);
      Alert.alert(
        "Permission Error",
        `Failed to request permissions: ${error}`
      );
      return false;
    }
  }

  if (Platform.OS === "ios") {
    // iOS permissions are handled automatically by the SDK after Info.plist setup
    // We just need to make sure the Info.plist entries are correct
    console.log("📱 iOS - Permissions handled by Info.plist entries");
    return true;
  }

  return false;
};

// Check current permission status
const checkBluetoothPermissions = async (): Promise<string> => {
  if (Platform.OS === "web") {
    return "✅ Web - No permissions required";
  }

  if (Platform.OS === "android") {
    try {
      const androidVersion = parseInt(Platform.constants.Release as string, 10);
      let permissionsToCheck: any[] = [];

      if (androidVersion >= 12) {
        permissionsToCheck = [
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        ];
      } else {
        permissionsToCheck = [
          PermissionsAndroid.PERMISSIONS.BLUETOOTH,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_ADMIN,
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        ];
      }

      const results = await Promise.all(
        permissionsToCheck.map((permission: any) =>
          PermissionsAndroid.check(permission)
        )
      );

      const grantedCount = results.filter(Boolean).length;
      const totalCount = permissionsToCheck.length;

      if (grantedCount === totalCount) {
        return "✅ All permissions granted";
      } else {
        return `❌ ${grantedCount}/${totalCount} permissions granted`;
      }
    } catch (error) {
      return `❌ Error checking permissions: ${error}`;
    }
  }

  if (Platform.OS === "ios") {
    return "ℹ️ iOS - Check Info.plist entries";
  }

  return "❓ Unknown platform";
};

// Inner component that uses the terminal
function PaymentContent() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const workingOrder = useAppSelector((state) => state.sales.workingOrder);
  const selectedLocation = useAppSelector(
    (state) => state.restaurant.SelectedLocation
  );
  const franchiseId = selectedLocation?.franchise_id;
  const [isProcessing, setIsProcessing] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<string>(
    "Initializing SDK..."
  );
  const [discoveredReaders, setDiscoveredReaders] = useState<any[]>([]);
  const [isSDKInitialized, setIsSDKInitialized] = useState(false);
  const [selectedTestCard, setSelectedTestCard] = useState(TEST_CARDS[0]);
  const [simulatedPaymentIntent, setSimulatedPaymentIntent] =
    useState<any>(null);
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [diagnostics, setDiagnostics] = useState<string[]>([]);
  const [tokenFetchStatus, setTokenFetchStatus] =
    useState<string>("Not tested");
  const [permissionStatus, setPermissionStatus] =
    useState<string>("Not checked");

  // Add diagnostic logging
  const addDiagnostic = (message: string) => {
    console.log(`🔍 DIAGNOSTIC: ${message}`);
    setDiagnostics((prev) => [
      ...prev.slice(-9),
      `${new Date().toLocaleTimeString()}: ${message}`,
    ]);
  };

  // Check permissions on mount
  const checkPermissions = async () => {
    const status = await checkBluetoothPermissions();
    setPermissionStatus(status);
    addDiagnostic(`Permission status: ${status}`);
  };

  // Request permissions
  const handleRequestPermissions = async () => {
    addDiagnostic("Requesting Bluetooth permissions...");
    const granted = await requestBluetoothPermissions();

    if (granted) {
      addDiagnostic("✅ Permissions granted successfully");
      await checkPermissions();
    } else {
      addDiagnostic("❌ Permissions denied");
    }
  };

  // ✅ Get initialize function from useStripeTerminal
  const {
    initialize,
    discoverReaders,
    connectReader,
    retrievePaymentIntent,
    collectPaymentMethod,
    confirmPaymentIntent,
    setSimulatedCard,
    cancelDiscovering,
    connectedReader,
  } = useStripeTerminal({
    onUpdateDiscoveredReaders: (readers: any) => {
      addDiagnostic(
        `onUpdateDiscoveredReaders called with ${readers?.length || 0} readers`
      );
      console.log("📡 Discovered readers:", readers);
      setDiscoveredReaders(readers || []);

      if (readers && readers.length > 0) {
        setConnectionStatus(
          `Found ${readers.length} reader(s) - Tap to connect`
        );
        addDiagnostic(`Successfully found ${readers.length} reader(s)`);
        // Auto-connect to first reader for simulated environment
        if (Platform.OS === "web" || readers[0]?.simulated) {
          connectToReader(readers[0]);
        }
      } else {
        setConnectionStatus("No readers found");
        addDiagnostic("No readers were discovered");
      }
    },
    onDidChangeConnectionStatus: (status: any) => {
      addDiagnostic(`Connection status changed to: ${status}`);
      console.log("🔗 Connection status changed:", status);
      switch (status) {
        case "discovering":
          setConnectionStatus("Discovering readers...");
          setIsDiscovering(true);
          break;
        case "connecting":
          setConnectionStatus("Connecting to reader...");
          break;
        case "connected":
          setConnectionStatus("Connected to reader");
          setIsDiscovering(false);
          break;
        case "notConnected":
          setConnectionStatus("Not connected");
          setIsDiscovering(false);
          break;
        default:
          setConnectionStatus(`Status: ${status}`);
          setIsDiscovering(false);
      }
    },
    onDidReportUnexpectedReaderDisconnect: () => {
      addDiagnostic("Unexpected reader disconnect reported");
    },
    onDidChangePaymentStatus: (status: any) => {
      addDiagnostic(`Payment status changed to: ${status}`);
    },
    onDidReportReaderEvent: (event: any) => {
      addDiagnostic(`Reader event: ${event}`);
    },
  });

  // Test connection token fetching
  const testConnectionToken = async () => {
    try {
      setTokenFetchStatus("Testing...");
      addDiagnostic("Testing connection token fetch...");

      // For testing, use the same tokenProvider logic as StripeTerminalProvider
      const locationId = selectedLocation?.location_id;
      if (!locationId) {
        throw new Error("No location selected for connection token test");
      }
      const token = await fetchConnectionToken(locationId);
      if (token && token.length > 0) {
        setTokenFetchStatus(`✅ Success (${token.substring(0, 20)}...)`);
        addDiagnostic("Connection token fetch successful");
      } else {
        setTokenFetchStatus("❌ Empty token");
        addDiagnostic("Connection token fetch returned empty token");
      }
    } catch (error: any) {
      setTokenFetchStatus(`❌ Error: ${error.message}`);
      addDiagnostic(`Connection token fetch failed: ${error.message}`);
    }
  };

  // ✅ CRITICAL: Initialize the SDK explicitly
  useEffect(() => {
    if (Platform.OS === "web") {
      setConnectionStatus("Web platform - Ready to discover readers");
      setIsSDKInitialized(true);
      addDiagnostic("Web platform initialized");
      setPermissionStatus("✅ Web - No permissions required");
    } else {
      initializeSDK();
      checkPermissions();
    }
    // Test connection token on component mount
    testConnectionToken();
  }, []);

  // ✅ Separate initialization function
  const initializeSDK = async () => {
    try {
      addDiagnostic("Starting SDK initialization...");
      console.log("🔧 Initializing Stripe Terminal SDK...");
      setConnectionStatus("Initializing SDK...");

      if (!initialize) {
        throw new Error("initialize function not available - check SDK import");
      }

      const initResult = await initialize();
      addDiagnostic(`Initialize result: ${JSON.stringify(initResult)}`);

      if (initResult?.error) {
        addDiagnostic(`SDK initialization error: ${initResult.error.message}`);
        console.error("❌ SDK initialization error:", initResult.error);
        setConnectionStatus(
          `Initialization error: ${initResult.error.message}`
        );
        return;
      }

      console.log("✅ Stripe Terminal SDK initialized successfully");
      addDiagnostic("SDK initialized successfully");
      setIsSDKInitialized(true);
      setConnectionStatus("SDK Ready - Check permissions and discover readers");
    } catch (error: any) {
      addDiagnostic(`SDK initialization exception: ${error.message}`);
      console.error("💥 SDK initialization exception:", error);
      setConnectionStatus("Failed to initialize SDK");
    }
  };

  // ✅ Updated discoverReaders function with permission checking
  const handleDiscoverReaders = async () => {
    if (Platform.OS === "web") {
      setConnectionStatus("Web platform - Simulating reader discovery");
      setIsDiscovering(true);
      addDiagnostic("Starting web platform simulation");

      // Simulate discovery delay
      setTimeout(() => {
        setDiscoveredReaders([
          {
            id: "simulated_reader_1",
            label: "Simulated Reader 1",
            locationId: "tml_GDvTkABtlNi9XW",
            serialNumber: "SIM-001",
            simulated: true,
          },
          {
            id: "simulated_reader_2",
            label: "Simulated Reader 2",
            locationId: "tml_GDvTkABtlNi9XW",
            serialNumber: "SIM-002",
            simulated: true,
          },
        ]);
        setConnectionStatus("Found 2 simulated readers - Auto-connecting...");
        setIsDiscovering(false);
        addDiagnostic("Web simulation completed");
      }, 1500);
      return;
    }

    // Comprehensive pre-flight checks
    if (!isSDKInitialized) {
      addDiagnostic("❌ SDK not initialized - cannot discover readers");
      console.error("❌ SDK not initialized yet");
      setConnectionStatus("Please wait for SDK initialization");
      Alert.alert(
        "Error",
        "SDK not initialized. Please wait for initialization to complete."
      );
      return;
    }

    if (!discoverReaders) {
      addDiagnostic("❌ discoverReaders function not available");
      console.error("❌ discoverReaders function not available");
      setConnectionStatus("discoverReaders function not available");
      Alert.alert(
        "Error",
        "discoverReaders function not available. Check SDK setup."
      );
      return;
    }

    // ✅ NEW: Check permissions before discovery
    const currentPermissionStatus = await checkBluetoothPermissions();
    addDiagnostic(`Current permissions: ${currentPermissionStatus}`);

    if (currentPermissionStatus.includes("❌")) {
      Alert.alert(
        "Permissions Required",
        "Bluetooth permissions are required to discover readers. Please grant permissions first.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Request Permissions", onPress: handleRequestPermissions },
        ]
      );
      return;
    }

    try {
      addDiagnostic(
        "🔍 Starting reader discovery with comprehensive logging..."
      );
      console.log("🔍 Starting simulated reader discovery...");
      setConnectionStatus("Discovering readers...");
      setIsDiscovering(true);
      setDiscoveredReaders([]); // Clear previous results

      // Create the discovery configuration
      const discoveryConfig = {
        discoveryMethod: "bluetoothScan" as const,
        simulated: true,
      };

      addDiagnostic(`Discovery config: ${JSON.stringify(discoveryConfig)}`);
      console.log("📋 Discovery configuration:", discoveryConfig);

      // Start discovery - this will trigger onUpdateDiscoveredReaders callback
      // The discoverReaders promise will NOT resolve until discovery is cancelled
      const discoveryPromise = discoverReaders(discoveryConfig);

      addDiagnostic(
        "✅ discoverReaders called successfully - waiting for callbacks"
      );
      console.log("✅ discoverReaders called - waiting for callbacks...");

      // Set up the promise handling
      discoveryPromise
        .then((result: any) => {
          addDiagnostic(
            `Discovery promise resolved: ${JSON.stringify(result)}`
          );
          console.log("📡 Discovery promise resolved:", result);
        })
        .catch((error: any) => {
          addDiagnostic(`Discovery promise rejected: ${error.message}`);
          console.error("❌ Discovery error:", error);
          setConnectionStatus(`Discovery error: ${error.message}`);
          setIsDiscovering(false);

          // Show detailed error to user
          Alert.alert(
            "Discovery Error",
            `Failed to discover readers: ${error.message}\n\nError Code: ${error.code || "Unknown"}\n\nCheck:\n- Bluetooth permissions\n- Location ID validity\n- Network connection\n- API key setup`
          );
        });

      // Auto-stop discovery after 10 seconds to see results
      setTimeout(async () => {
        if (isDiscovering) {
          try {
            addDiagnostic("⏰ Auto-stopping discovery after timeout");
            await cancelDiscovering();
            console.log("✅ Discovery cancelled after timeout");
          } catch (error: any) {
            addDiagnostic(`Error cancelling discovery: ${error.message}`);
            console.error("Error cancelling discovery:", error);
          }
        }
      }, 10000);
    } catch (error: any) {
      addDiagnostic(`💥 Discovery exception: ${error.message}`);
      console.error("💥 Discovery exception:", error);
      setConnectionStatus(
        `Failed to discover readers: ${error.message || "Unknown error"}`
      );
      setIsDiscovering(false);

      Alert.alert(
        "Discovery Failed",
        `Exception during discovery: ${error.message}\n\nThis usually indicates:\n- SDK initialization issues\n- Invalid configuration\n- Missing permissions`
      );
    }
  };

  // ✅ Stop discovery manually
  const handleStopDiscovery = async () => {
    if (Platform.OS === "web") {
      setIsDiscovering(false);
      setConnectionStatus("Discovery stopped");
      addDiagnostic("Web discovery stopped manually");
      return;
    }

    try {
      addDiagnostic("🛑 Manually stopping discovery...");
      await cancelDiscovering();
      setIsDiscovering(false);
      console.log("✅ Discovery stopped by user");
      addDiagnostic("Discovery stopped successfully");
    } catch (error: any) {
      addDiagnostic(`Error stopping discovery: ${error.message}`);
      console.error("Error stopping discovery:", error);
    }
  };

  // ✅ Updated connectToReader function
  const connectToReader = async (reader: any) => {
    if (Platform.OS === "web") {
      setConnectionStatus(`Connected to ${reader.label} (Web Simulation)`);
      addDiagnostic(`Web simulation connected to ${reader.label}`);
      return;
    }

    try {
      addDiagnostic(
        `🔗 Attempting to connect to reader: ${reader.label || reader.id || "Unknown Reader"}`
      );
      setConnectionStatus("Connecting to reader...");

      // ✅ Handle simulated readers properly
      let locationIdToUse = reader.locationId;

      // For simulated readers, use the simulated location
      if (reader.simulated && reader.location?.id) {
        locationIdToUse = reader.location.id;
        addDiagnostic(`Using simulated location: ${locationIdToUse}`);
      } else if (reader.simulated) {
        // Fallback for simulated readers without location object
        locationIdToUse = "tml_GDvTkABtlNi9XW";
        addDiagnostic(`Using fallback simulated location: ${locationIdToUse}`);
      } else {
        // For real readers, use the provided location ID
        locationIdToUse = reader.locationId || "tml_GDvTkABtlNi9XW";
        addDiagnostic(`Using real reader location: ${locationIdToUse}`);
      }

      const connectionConfig = {
        reader: reader,
        locationId: locationIdToUse,
        autoReconnectOnUnexpectedDisconnect: true,
      };

      addDiagnostic(
        `Connection config: ${JSON.stringify(connectionConfig, null, 2)}`
      );

      const { reader: connectedReader, error } = await connectReader(
        connectionConfig,
        "bluetoothScan"
      );

      if (error) {
        addDiagnostic(
          `Connection error: ${error.message} (Code: ${error.code || "Unknown"})`
        );
        setConnectionStatus(`Connection error: ${error.message}`);
        console.error("Connection error:", error);

        // Show detailed error to user
        Alert.alert(
          "Connection Failed",
          `Failed to connect to reader: ${error.message}\n\nError Code: ${error.code || "Unknown"}\n\nTroubleshooting:\n- Check reader battery\n- Verify location ID\n- Try discovering readers again`,
          [
            { text: "OK" },
            { text: "Retry Discovery", onPress: handleDiscoverReaders },
          ]
        );
        return;
      }

      const readerName =
        connectedReader?.label ||
        connectedReader?.id ||
        connectedReader?.serialNumber ||
        "simulated reader";
      addDiagnostic(`Successfully connected to reader: ${readerName}`);
      setConnectionStatus(`Connected to ${readerName}`);

      // Show success message
      Alert.alert("Success", `Connected to ${readerName}`);
    } catch (error: any) {
      addDiagnostic(`Connection exception: ${error.message}`);
      setConnectionStatus("Failed to connect to reader");
      console.error("Connection error:", error);

      Alert.alert(
        "Connection Error",
        `Exception during connection: ${error.message}\n\nThis usually indicates:\n- SDK issues\n- Invalid reader object\n- Network problems`
      );
    }
  };

  // Update simulated card when test card selection changes
  const handleTestCardSelection = async (testCard: (typeof TEST_CARDS)[0]) => {
    setSelectedTestCard(testCard);
    addDiagnostic(`Selected test card: ${testCard.name}`);

    if (Platform.OS !== "web" && setSimulatedCard) {
      try {
        const { error } = await setSimulatedCard(testCard.number);
        if (error) {
          addDiagnostic(`Failed to set simulated card: ${error.message}`);
          console.error("Failed to set simulated card:", error);
        } else {
          addDiagnostic(`✅ Set simulated card to: ${testCard.name}`);
          console.log(`✅ Set simulated card to: ${testCard.name}`);
        }
      } catch (error: any) {
        addDiagnostic(`Exception setting simulated card: ${error.message}`);
        console.error("Exception setting simulated card:", error);
      }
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
        // Web simulation: Create simulated payment intent and set up for confirmation
        const paymentParams = createPaymentParamsFromOrder(
          workingOrder,
          franchiseId || undefined
        );

        setSimulatedPaymentIntent({
          id: `pi_simulated_${Date.now()}`,
          status: "requires_confirmation",
          amount: Math.round(orderTotal * 100), // Convert to cents
          currency: "usd",
          testCard: selectedTestCard,
        });

        setConnectionStatus(
          "Payment intent created - Select 'Complete Payment' to finish"
        );
        setIsProcessing(false);
      } else {
        // Real mobile implementation
        // 1. Create payment params from the working order
        const paymentParams = createPaymentParamsFromOrder(
          workingOrder,
          franchiseId || undefined
        );

        // Override location_id with the correct selected location ID
        if (selectedLocation?.location_id) {
          paymentParams.location = selectedLocation.location_id;
        }

        // 2. Process payment through Stripe Terminal
        const result = await processPayment(
          {
            retrievePaymentIntent,
            collectPaymentMethod,
            confirmPaymentIntent,
          },
          paymentParams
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
        setIsProcessing(false);
      }
    } catch (error) {
      Alert.alert("Error", `Payment failed: ${error}`);
      setIsProcessing(false);
    }
  }

  // Complete simulated payment (web only)
  const completeSimulatedPayment = async () => {
    if (!simulatedPaymentIntent) return;

    setIsProcessing(true);

    // Simulate processing time
    await new Promise((resolve) => setTimeout(resolve, 2000));

    // Simulate success/failure based on selected test card
    const isSuccess =
      !selectedTestCard.method.includes("declined") &&
      !selectedTestCard.method.includes("error");

    if (isSuccess) {
      Alert.alert(
        "Success",
        `Payment completed successfully with ${selectedTestCard.name}!`,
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
        `Payment declined: ${selectedTestCard.name}`
      );
    }

    setSimulatedPaymentIntent(null);
    setIsProcessing(false);
  };

  const orderTotal = workingOrder.items.reduce((sum, item) => {
    const modPrice = (item.modifications || []).reduce(
      (modSum, mod) => modSum + mod.price,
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

      {/* Platform indicator */}
      {Platform.OS === "web" && (
        <View className="bg-yellow-100 p-3 rounded-lg mb-4">
          <Text className="text-yellow-800 text-center">
            Running on web - Using payment simulation
          </Text>
        </View>
      )}

      {/* Diagnostics Panel */}
      <View className="bg-white p-4 rounded-lg mb-6">
        <Text className="text-lg font-semibold mb-2">🔧 Diagnostics</Text>
        <View className="mb-3">
          <Text className="text-sm text-gray-600">
            SDK Initialized: {isSDKInitialized ? "✅ Yes" : "❌ No"}
          </Text>
          <Text className="text-sm text-gray-600">Platform: {Platform.OS}</Text>
          <Text className="text-sm text-gray-600">
            Connection Token: {tokenFetchStatus}
          </Text>
          <Text className="text-sm text-gray-600">
            Permissions: {permissionStatus}
          </Text>
          <Text className="text-sm text-gray-600">
            Franchise ID: {franchiseId ? `✅ ${franchiseId}` : "❌ Not set"}
          </Text>
          <Text className="text-sm text-gray-600">
            Working Order Location: {workingOrder?.location_id || "❌ Not set"}
          </Text>
          <Text className="text-sm text-gray-600">
            Selected Location:{" "}
            {selectedLocation?.location_id
              ? `✅ ${selectedLocation.location_id}`
              : "❌ Not set"}
          </Text>
        </View>

        <View className="flex-row gap-2 mb-3">
          <TouchableOpacity
            onPress={testConnectionToken}
            className="flex-1 bg-purple-500 p-2 rounded"
          >
            <Text className="text-white text-center text-xs">Test Token</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={checkPermissions}
            className="flex-1 bg-blue-500 p-2 rounded"
          >
            <Text className="text-white text-center text-xs">Check Perms</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleRequestPermissions}
            className="flex-1 bg-green-500 p-2 rounded"
          >
            <Text className="text-white text-center text-xs">
              Request Perms
            </Text>
          </TouchableOpacity>
        </View>

        <Text className="text-xs text-gray-500 mb-2">Recent Events:</Text>
        <View className="max-h-24">
          {diagnostics.slice(-3).map((diagnostic, index) => (
            <Text key={index} className="text-xs text-gray-600">
              {diagnostic}
            </Text>
          ))}
        </View>

        {diagnostics.length > 3 && (
          <TouchableOpacity
            onPress={() =>
              Alert.alert("Full Diagnostics", diagnostics.join("\n"))
            }
            className="mt-1"
          >
            <Text className="text-xs text-blue-600">
              View All ({diagnostics.length} events)
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Connection Status */}
      <View className="bg-white p-4 rounded-lg mb-6">
        <Text className="text-lg font-semibold mb-2">Reader Status</Text>
        <Text className="text-gray-700 mb-3">{connectionStatus}</Text>

        <View className="flex-row gap-2">
          <TouchableOpacity
            onPress={handleDiscoverReaders}
            disabled={
              (!isSDKInitialized && Platform.OS !== "web") || isDiscovering
            }
            className={`flex-1 p-2 rounded ${
              (!isSDKInitialized && Platform.OS !== "web") || isDiscovering
                ? "bg-gray-400"
                : "bg-blue-500"
            }`}
          >
            <Text className="text-white text-center">
              {isDiscovering ? "Discovering..." : "Discover Readers"}
            </Text>
          </TouchableOpacity>

          {isDiscovering && (
            <TouchableOpacity
              onPress={handleStopDiscovery}
              className="flex-1 p-2 rounded bg-orange-500"
            >
              <Text className="text-white text-center">Stop Discovery</Text>
            </TouchableOpacity>
          )}
        </View>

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
                  onPress={() => connectToReader(reader)}
                  className="p-2 bg-gray-100 rounded mb-1"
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

        {/* Connection Status */}
        {connectedReader && (
          <View className="mt-3 p-2 bg-green-100 rounded">
            <Text className="text-sm text-green-800">
              ✅ Connected to: {connectedReader.label || connectedReader.id}
            </Text>
          </View>
        )}
      </View>

      {/* Test Card Selection */}
      <View className="bg-white p-4 rounded-lg mb-6">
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
      <View className="bg-white p-4 rounded-lg mb-6">
        <Text className="text-lg font-semibold mb-2">Order Summary</Text>
        <Text className="text-gray-700">
          Customer:{" "}
          {`${workingOrder.customer.first_name} ${workingOrder.customer.last_name}`.trim() ||
            "No customer info"}
        </Text>
        <Text className="text-gray-700">
          Items: {workingOrder.items.length}
        </Text>
        <Text className="text-xl font-bold mt-2">
          Total: ${orderTotal.toFixed(2)}
        </Text>
      </View>

      {/* Payment Buttons */}
      {!simulatedPaymentIntent ? (
        <TouchableOpacity
          onPress={handlePayment}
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
          onPress={completeSimulatedPayment}
          disabled={isProcessing}
          className={`p-4 rounded-lg ${
            isProcessing ? "bg-gray-400" : "bg-purple-500"
          }`}
        >
          <Text className="text-white text-center text-lg font-bold">
            {isProcessing ? "Processing..." : "Complete Payment"}
          </Text>
        </TouchableOpacity>
      )}

      {/* Cancel Button */}
      <TouchableOpacity
        onPress={() => router.back()}
        className="bg-gray-500 p-4 rounded-lg mt-4"
      >
        <Text className="text-white text-center text-lg">Cancel</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

// Main component wrapped with StripeTerminalProvider
function PaymentScreen() {
  if (Platform.OS === "web") {
    // For web, don't wrap with StripeTerminalProvider
    return <PaymentContent />;
  }

  // Create a tokenProvider that includes the locationId
  const tokenProvider = async () => {
    // Get the current location from Redux store
    // Note: This is a simplified approach - in production you might want to
    // pass locationId through navigation params or context
    const selectedLocation = store.getState().restaurant.SelectedLocation;
    const locationId = selectedLocation?.location_id;

    if (!locationId) {
      throw new Error("No location selected - cannot create connection token");
    }

    return await fetchConnectionToken(locationId);
  };

  return (
    <StripeTerminalProvider tokenProvider={tokenProvider}>
      <PaymentContent />
    </StripeTerminalProvider>
  );
}

export default PaymentScreen;
