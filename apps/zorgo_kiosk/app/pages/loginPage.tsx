import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { useAppStore } from "../store/useAppStore";


const LoginPage = () => {
  const { loginStatus, loginWithGoogle, currentSession } = useAppStore();

  const handleLogin = async () => {
    try {
      await loginWithGoogle();
    } catch (error) {
      console.error("Kiosk: Login failed:", error);
    }
  };

  if (loginStatus === "pending") {
    return (
      <View className="flex-1 justify-center items-center bg-neutral-100">
        <ActivityIndicator size="large" color="#9333ea" />
        <Text className="mt-3 text-lg font-semibold text-neutral-700">
          Signing In...
        </Text>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-purple-600 items-center justify-center p-5">
      <View
        className="absolute items-center"
      >
        <View className="items-center mb-10">
          <Text className="text-7xl font-bold tracking-wide text-white">
            Zorgo
          </Text>
          <Text className="text-3xl text-purple-200">Kiosk Portal</Text>
        </View>

        <Text className="text-xl text-center text-purple-100 mb-10 max-w-md">
          Welcome! Please sign in with your Google account to access the kiosk.
        </Text>

        <TouchableOpacity
          onPress={handleLogin}
          className="w-72 py-4 bg-black rounded-lg active:bg-neutral-800"
        >
          <Text className="text-center text-lg text-white font-semibold">
            Sign In with Google
          </Text>
        </TouchableOpacity>

        {/* Debug: Show logout button if user has session */}
        {currentSession?.user?.id && (
          <TouchableOpacity
            onPress={() => {}}
            className="w-72 py-3 bg-red-600 rounded-lg active:bg-red-700 mt-4"
          >
            <Text className="text-center text-sm text-white font-semibold">
              Logout (Debug)
            </Text>
          </TouchableOpacity>
        )}

        {loginStatus === "failed" && (
          <View className="mt-5 bg-red-100 p-3 rounded-lg max-w-xs w-full">
            <Text className="text-red-700 text-center font-medium">
              Login failed. Please check your connection and try again.
            </Text>
          </View>
        )}
      </View>

      <Text className="absolute bottom-10 text-xs text-purple-300 text-center">
        Ensure you are using the correct Google account associated with your
        Zorgo franchise.
      </Text>
    </View>
  );
};

export default LoginPage;