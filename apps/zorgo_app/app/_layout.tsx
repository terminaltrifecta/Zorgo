import { useFonts } from "expo-font";
import { Provider } from "react-redux";
import { store, persistor } from "./redux/store";
import { View, Platform } from "react-native";
import MountThunks from "./components/MountThunks";
import Sidebar from "./components/Sidebar";
import { Stack } from "expo-router";
import "../global.css";
import { NewOrdersNotificationModal } from "./components/NewOrder";
import { AutoPrintHandler } from "./components/AutoPrintHandler";
import { useAppSelector } from "./redux/store";
import { router } from "expo-router";
import { useState } from "react";
import { useEffect } from "react";
import { useRef } from "react";
import { PersistGate } from "redux-persist/integration/react";
import { Audio } from "expo-av";

export function AppContent() {
  const [showNotification, setShowNotification] = useState(false);
  const quantityNewOrder = useAppSelector((s) => s.orders.newOrders.length);
  const soundRef = useRef<Audio.Sound>();

  useEffect(() => {
    // Load sound on mount
    async function loadSound() {
      const { sound } = await Audio.Sound.createAsync(
        require("../assets/sounds/ding.mp3"),
        { isLooping: true }
      );
      soundRef.current = sound;
    }
    loadSound();

    // Cleanup on unmount
    return () => {
      if (soundRef.current) {
        soundRef.current.unloadAsync();
      }
    };
  }, []);

  // keep track of the previous orders count
  const prevOrdersRef = useRef<number>(quantityNewOrder);

  useEffect(() => {
    // if it increased, fire the notification
    if (quantityNewOrder > prevOrdersRef.current) {
      setShowNotification(true);
      // Play sound when new order arrives
      if (soundRef.current) {
        soundRef.current.playAsync();
      }
    }
    // update our "previous" for next render
    prevOrdersRef.current = quantityNewOrder;
  }, [quantityNewOrder]);

  const handleClose = () => {
    setShowNotification(false);
    // Stop sound when notification is dismissed
    if (soundRef.current) {
      soundRef.current.stopAsync();
    }
  };

  const handleViewOrders = () => {
    router.replace("/main/orders");
    setShowNotification(false);
  };

  return (
    <View className="flex-1 flex-row bg-white">
      <AutoPrintHandler />
      
      <NewOrdersNotificationModal
        isVisible={showNotification}
        onClose={handleClose}
        onViewOrders={handleViewOrders}
        orderCount={quantityNewOrder}
      />

      {/* Sidebar container - isolated layout calculations */}
      <View className="w-64 h-full bg-black overflow-hidden">
        <Sidebar />
      </View>

      {/* Main content container - isolated layout calculations */}
      <View className="flex-1 bg-white h-full overflow-hidden">
        <Stack
          screenOptions={{
            headerShown: false,
            // Android-specific optimizations to prevent layout flickering
            ...(Platform.OS === "android" && {
              animation: "none", // More aggressive animation disabling
              animationDuration: 0, // Zero duration for any remaining animations
              gestureEnabled: false, // Disable gesture animations
              cardStyle: {
                backgroundColor: "#FFFFFF", // Consistent background
              },
              contentStyle: {
                backgroundColor: "#FFFFFF", // Ensure content background is consistent
              },
            }),
          }}
        />
      </View>
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    "SFProDisplay-Regular": require("../assets/fonts/SF-Pro-Display-Regular.otf"),
    "SFProDisplay-Medium": require("../assets/fonts/SF-Pro-Display-Medium.otf"),
    "SFProDisplay-Semibold": require("../assets/fonts/SF-Pro-Display-Semibold.otf"),
    "SFProDisplay-Bold": require("../assets/fonts/SF-Pro-Display-Bold.otf"),
  });

  if (!fontsLoaded) {
    return null;
  }

  return (
    <Provider store={store}>
      <PersistGate loading={null} persistor={persistor}>
        <MountThunks />
        <AppContent />
      </PersistGate>
    </Provider>
  );
}
