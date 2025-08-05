import React, { useEffect } from "react";
import { useFonts } from "expo-font";
import { Slot, SplashScreen } from "expo-router";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { StripeTerminalProvider } from "@stripe/stripe-terminal-react-native";
import "../global.css";
import { InactivityProvider } from "./components/InactivityProvider";
import { StoreInitializer } from "./components/StoreInitializer";
import { TerminalProvider } from "./components/TerminalInitializer";
import { tokenProvider } from "./store/usePaymentStore";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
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

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StripeTerminalProvider logLevel="verbose" tokenProvider={tokenProvider}>
        <TerminalProvider>
          <StoreInitializer>
            <InactivityProvider>
              <Slot />
            </InactivityProvider>
          </StoreInitializer>
        </TerminalProvider>
      </StripeTerminalProvider>
    </GestureHandlerRootView>
  );
}
