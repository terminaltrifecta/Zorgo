import React, { useState, useEffect } from "react";
import { Platform } from "react-native";

import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { useAppDispatch } from "../redux/hooks";
import { supabase } from "../supabase/supabase";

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
      const redirectUrl = "zorgoapplication://main/orders";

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

// fetch available users from supabase
export const fetchAvailableUsers = async () => {
  try {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error) {
      console.error("Error fetching user after login:", error.message);
      return null;
    } else {
      console.log("User fetched:", user);
      authEvents.setAuthComplete(true);
      console.log(user);
      return user;
    }
  } catch (error) {
    console.error("Error re-fetching user:", error);
    return null; // Return null to indicate no user or error
  }
};

export const handleLogout = async () => {
  const { error } = await supabase.auth.signOut();
  if (error) {
    console.error("Error logging out:", error.message);
  } else {
    console.log("User logged out successfully.");
  }
};

export const useAuthDeepLinking = () => {
  const fetchUserForDeepLink = fetchAvailableUsers; // Create a local reference to fetchUser
  useEffect(() => {
    const handleDeepLink = async (event: { url: string }) => {
      const url = new URL(event.url);
      if (
        url.pathname === "/main/orders" ||
        url.searchParams.has("access_token")
      ) {
        // Handle auth callback for the main/orders route
        console.log("Deep link received for auth:", event.url);
        await fetchUserForDeepLink(); // Use the local reference
      }
    };

    const subscription = Linking.addEventListener("url", handleDeepLink); // Check if the app was launched from a deep link

    Linking.getInitialURL().then((url) => {
      if (url) {
        handleDeepLink({ url });
      }
    });

    return () => {
      subscription.remove();
    };
  }, []); // Keep empty dependency array if only intended to run on mount and unmount
};
