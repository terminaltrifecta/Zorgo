import React from "react";
import { View, ActivityIndicator, Text } from "react-native";
import { useAppSelector } from "./redux/store";
import LoginPage from "./authPages/LoginPage";
import { Redirect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

const RootIndexPage = () => {
  const { loginStatus, displayMainContent, franchiseId } = useAppSelector(
    (state) => state.session
  );

  if (loginStatus === "pending") {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-neutral-100">
        <ActivityIndicator size="large" className="text-purple-600" />
        <Text className="mt-3 text-lg font-semibold text-neutral-700">
          Loading...
        </Text>
      </SafeAreaView>
    );
  }

  if (loginStatus === "logged_in" && displayMainContent) {
    if (franchiseId) {
      // Kiosk is set up with a location - go to phone lookup for customers
      return <Redirect href="/main/phone-lookup" />;
    } else {
      // Logged in but no location selected - go to location setup
      return <Redirect href="/authPages/locationSelect" />;
    }
  }

  return <LoginPage />;
};

export default RootIndexPage;
