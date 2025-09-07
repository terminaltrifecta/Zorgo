import React, { useState, useEffect } from "react";
import { Platform } from "react-native";

import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { useAppDispatch } from "../redux/hooks";
import { supabase } from "../supabase/supabase";
import { store } from "../redux/store";
import { fetchCurrentSession } from "../redux/slices/sessionSlice";

export const authEvents = {
  authComplete: false,
  setAuthComplete: (complete: boolean) => {
    authEvents.authComplete = complete;
  },
};

// use THIS function when actually building the app
export const handleGoogleLogin = async () => {
  try {
    if (Platform.OS === "web") {
      console.log("Using browser redirect flow for Google Sign-in.");
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `http://localhost:8081/main`, // Redirect to callback route
          queryParams: {
            prompt: "select_account", // Optional: Force account selection
          },
        },
      });

      if (error) {
        throw error;
      }
      return null;
    } else {
      const redirectUrl = "zorgokiosk://main/kiosk";

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: redirectUrl,
          skipBrowserRedirect: true,
          queryParams: {
            prompt: "select_account",
          },
        },
      });

      if (error) throw error;

      const result = await WebBrowser.openAuthSessionAsync(
        data.url,
        redirectUrl
      );

      WebBrowser.dismissBrowser();

      if (result.type === "success") {
        const resultUrl = result.url;

        const url = new URL(resultUrl);
        let params = new URLSearchParams(url.hash.slice(1));
        if (!params.get("access_token")) {
          params = new URLSearchParams(url.search);
        }
        const access_token = params.get("access_token");
        const refresh_token = params.get("refresh_token");

        if (!access_token || !refresh_token) {
          throw new Error("Tokens not found in redirect URL");
        }
        const { error: authError } = await supabase.auth.setSession({
          access_token,
          refresh_token,
        });

        if (authError) throw authError;

        return fetchAvailableUsers(); // Return the promise from fetchUser so the component can handle it
      }
    }
  } catch (error) {
    console.error("Google login failed:", error);
    throw error; // Re-throw the error so the component can handle it
  }
};

//temporary for web testing
export const webGoogleLogin = async (): Promise<any> => {
  return new Promise(async (resolve, reject) => {
    try {
      authEvents.setAuthComplete(false);

      await supabase.auth.signOut();

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `http://localhost:8081/authPages/login`, // Redirect to callback route
          queryParams: {
            prompt: "select_account", // Optional: Force account selection
          },
        },
      });

      if (data) {
        console.log("Google login initiated:", data);
        return { initiated: true };
      } else {
        console.log("Error signing in with Google:", error);
      }
    } catch {
      console.error("Google login failed:", Error);
      throw Error; // Re-throw the error so the component can handle it
    }
  });
};

// Fetch current user from Supabase
export const fetchAvailableUsers = async () => {
  try {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (error) {
      console.error("Kiosk: Error fetching user:", error.message);
      return null;
    }
    console.log("Kiosk: User fetched:", user);
    return user;
  } catch (error) {
    console.error("Kiosk: Error re-fetching user:", error);
    return null;
  }
};

// Handle user logout
export const handleLogout = async () => {
  const { error } = await supabase.auth.signOut();
  if (error) {
    console.error("Kiosk: Error logging out:", error.message);
  } else {
    console.log("Kiosk: User logged out successfully.");
  }
};

// Hook for handling deep linking for authentication
export const useAuthDeepLinking = () => {
  useEffect(() => {
    const handleDeepLink = async (event: { url: string }) => {
      const url = new URL(event.url);
      // Check if the URL path is the expected callback path
      // This path should match the one used in nativeRedirectTo in sessionSlice.tsx
      if (
        url.pathname === "/authcallback" ||
        url.searchParams.has("access_token")
      ) {
        console.log("Kiosk: Deep link received for auth:", event.url);
        // When a deep link is received, Supabase's onAuthStateChange should typically handle it.
        // However, explicitly fetching the session can be a fallback or ensure faster UI update.
        // It's important that the URL contains the session info (e.g., in the hash fragment)
        // for Supabase client to pick it up after WebBrowser.openAuthSessionAsync.
        store.dispatch(fetchCurrentSession({ source: "init" }));
      }
    };

    // Listen for incoming deep links
    const subscription = Linking.addEventListener("url", handleDeepLink);

    // Check if the app was opened with a deep link
    Linking.getInitialURL().then((url) => {
      if (url) {
        handleDeepLink({ url });
      }
    });

    return () => {
      subscription.remove();
    };
  }, []);
};

// Function to clean up all auth subscriptions when needed
export const cleanupAuthSubscriptions = () => {
  // For React Native environment
  const global = globalThis as {
    authCleanupFunctions?: Record<string, () => void>;
  };

  if (global.authCleanupFunctions) {
    console.log("Cleaning up auth subscriptions...");
    Object.values(global.authCleanupFunctions).forEach((cleanup) => {
      if (typeof cleanup === "function") {
        try {
          cleanup();
        } catch (e) {
          console.error("Error during auth cleanup:", e);
        }
      }
    });

    // Reset the cleanup functions object
    global.authCleanupFunctions = {};
  }
};

export default {
  useAuthDeepLinking,
  // Add other exported functions here
};
