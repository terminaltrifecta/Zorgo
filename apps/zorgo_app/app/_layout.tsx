import { useFonts } from "expo-font";
import { Provider } from "react-redux";
import { store } from "./redux/store";
import { StyleSheet, View } from "react-native";
import MountThunks from "./components/MountThunks";
import { TailwindProvider } from "tailwindcss-react-native";
import Sidebar from "./components/Sidebar";
import { Stack } from "expo-router";
import "global.css";
import { NewOrdersNotificationModal } from "./components/NewOrder";
import { useAppSelector } from "./redux/store";
import { router } from "expo-router";
import { useState } from "react";
import { useEffect } from "react";
import { useRef } from "react";

export function AppContent() {
  const [showNotification, setShowNotification] = useState(false);
  const quantityNewOrder = useAppSelector((s) => s.orders.newOrders.length);

  // keep track of the previous orders count
  const prevOrdersRef = useRef<number>(quantityNewOrder);

  useEffect(() => {
    // if it increased, fire the notification
    if (quantityNewOrder > prevOrdersRef.current) {
      setShowNotification(true);
    }
    // update our “previous” for next render
    prevOrdersRef.current = quantityNewOrder;
  }, [quantityNewOrder]);

  const handleClose = () => setShowNotification(false);

  const handleViewOrders = () => {
    router.push("/orders");
    setShowNotification(false);
  };

  return (
    <TailwindProvider platform="android">
      <View style={styles.flexRowContainer}>
        <NewOrdersNotificationModal
          isVisible={showNotification}
          onClose={handleClose}
          onViewOrders={handleViewOrders}
          orderCount={quantityNewOrder}
        />
        <Sidebar />
        <Stack screenOptions={{ headerShown: false }} />
      </View>
    </TailwindProvider>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    "SFProDisplay-Regular": require("@/assets/fonts/SF-Pro-Display-Regular.otf"),
    "SFProDisplay-Medium": require("@/assets/fonts/SF-Pro-Display-Medium.otf"),
    "SFProDisplay-Semibold": require("@/assets/fonts/SF-Pro-Display-Semibold.otf"),
    "SFProDisplay-Bold": require("@/assets/fonts/SF-Pro-Display-Bold.otf"),
  });

  return (
    <Provider store={store}>
      <MountThunks />
      <AppContent />
    </Provider>
  );
}

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: "transparent",
  },
  flexRowContainer: {
    flex: 1,
    flexDirection: "row", // This is key for sidebar layout
  },
  sidebarContainer: {
    width: "30%", // Fixed width for sidebar (64 units in tailwind is 256px)
    height: "100%",
    backgroundColor: "black",
  },
  contentContainer: {
    flex: 1,
    backgroundColor: "transparent",
  },
  keyboardView: {
    flex: 1,
    backgroundColor: "transparent",
  },
  scrollView: {
    flex: 1,
    backgroundColor: "transparent",
  },
  scrollContent: {
    flexGrow: 1,
    backgroundColor: "transparent",
  },
});
