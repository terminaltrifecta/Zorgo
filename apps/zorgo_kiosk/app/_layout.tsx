import { Stack } from "expo-router";
import { Mount } from "./components/Mount";
import React from "react";

export default function RootLayout() {
  console.log("RootLayout");
  return (
    <>
      <Mount />
      <Stack>
        <Stack.Screen name="index" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}