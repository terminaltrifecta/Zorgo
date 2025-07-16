import React from "react";
import { Stack } from "expo-router";

export default function MainLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="loginPage" />
      <Stack.Screen name="locationSelect" />
      <Stack.Screen name="kiosk" />
      <Stack.Screen name="checkout" />
      <Stack.Screen name="payment" />
      <Stack.Screen name="order-complete" />
      <Stack.Screen name="phone-lookup" />
      <Stack.Screen name="settings" />
    </Stack>
  );
}
