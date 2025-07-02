import React, { useEffect } from "react";
import { useFonts } from "expo-font";
import { Provider } from "react-redux";
import { store, persistor, useAppDispatch } from "./redux/store";
import { Slot, SplashScreen } from "expo-router";
import "../global.css";
import { PersistGate } from "redux-persist/integration/react";
import { initializeAuthListener } from "./redux/slices/sessionSlice";
import { useAuthDeepLinking } from "./utils/auth";
import { Text } from "react-native";
import { setRootLayoutMounted } from "./utils/layoutUtils";
import { InactivityProvider } from "./components/InactivityProvider";

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

const InitialLayout = () => {
  const dispatch = useAppDispatch();

  useEffect(() => {
    // Set the flag when the root layout mounts using the utility function
    setRootLayoutMounted(true);

    const promise = dispatch(initializeAuthListener());
    return () => {
      // Clear the flag when the root layout unmounts
      setRootLayoutMounted(false);

      promise
        .then((action) => {
          if (initializeAuthListener.fulfilled.match(action)) {
            const unsubscribe = action.payload;
            if (typeof unsubscribe === "function") {
              console.log("Kiosk: Unsubscribing from auth state changes.");
              unsubscribe();
            }
          }
        })
        .catch((error) => {
          console.error(
            "Kiosk: Error in auth listener promise during cleanup:",
            error
          );
        });
    };
  }, [dispatch]);

  useAuthDeepLinking();

  // Optional: Font loading
  const [fontsLoaded, fontError] = useFonts({
    "SFProDisplay-Regular": require("@/assets/fonts/SF-Pro-Display-Regular.otf"),
    "SFProDisplay-Medium": require("@/assets/fonts/SF-Pro-Display-Medium.otf"),
    "SFProDisplay-Semibold": require("@/assets/fonts/SF-Pro-Display-Semibold.otf"),
    "SFProDisplay-Bold": require("@/assets/fonts/SF-Pro-Display-Bold.otf"),
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return <Slot />;
};

export default function RootLayout() {
  return (
    <Provider store={store}>
      <PersistGate
        loading={<Text>Loading Persisted State...</Text>}
        persistor={persistor}
      >
        <InactivityProvider>
          <InitialLayout />
        </InactivityProvider>
      </PersistGate>
    </Provider>
  );
}
