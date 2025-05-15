import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  Platform,
  Image,
  KeyboardAvoidingView,
  TouchableOpacity,
} from "react-native";
import Animated, { useSharedValue } from "react-native-reanimated";

import { webGoogleLogin, fetchAvailableUsers } from "../../app/utils/auth";
import { useAppDispatch } from "../redux/store";
import { loginWithGoogle } from "../redux/slices/sessionSlice";

const LoginScreen = () => {
  const [isLoading, setIsLoading] = useState(false);

  const buttonOpacity = useSharedValue(0);
  const buttonTranslateY = useSharedValue(20);

  const dispatch = useAppDispatch();

  async function handleLogin() {
    setIsLoading(true);
    try {
      const result = await dispatch(loginWithGoogle()).unwrap();
      if (result) {
        console.log("Login successful: ", result);
      }
      fetchAvailableUsers();
    } catch (error) {
      console.error("Login error: ", error);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      className="flex-1"
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View className="h-full text-white bg-purple-600 justify-center items-center p-4 gap-2">
        <View>
          <Text className="text-7xl font-bold tracking-wide text-white dark:text-primary-dark">
            Zorgo
          </Text>
          <Text className="text-3xl text-secondary dark:text-secondary-dark">
            For Restaurants
          </Text>
        </View>

        <TouchableOpacity
          onPress={handleLogin}
          disabled={isLoading}
          className="w-72 py-4 bg-black rounded-lg shadow-lg"
        >
          <Text className="text-center text-lg text-white">
            Sign In with Google
          </Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

export default LoginScreen;
