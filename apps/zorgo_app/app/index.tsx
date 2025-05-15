// app/index.tsx
import { useEffect } from "react";
import { Redirect } from "expo-router";
import * as SplashScreen from "expo-splash-screen";

// Keep the splash screen visible while checking authentication
SplashScreen.preventAutoHideAsync();

export default function Index() {
  useEffect(() => {
    // In a real app, check auth state here (e.g. API call or token validation)
    const checkAuthState = async () => {
      try {
        // Simulated auth delay
        await new Promise((resolve) => setTimeout(resolve, 1000));
      } catch (e) {
        console.error(e);
      } finally {
        SplashScreen.hideAsync();
      }
    };

    checkAuthState();
  }, []);

  // After auth check, redirect to the login screen
  return <Redirect href="/authPages/login" />;
}
