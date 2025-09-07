import React from "react";
import { Stack } from "expo-router";

export default function MainLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="kiosk" />
      <Stack.Screen name="swipe" />
      <Stack.Screen name="checkout" />
      <Stack.Screen name="settings" />
    </Stack>
  );
} 