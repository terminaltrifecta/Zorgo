import { Stack } from "expo-router";
import "../global.css";
import { Mount } from "./components/Mount";
import React from "react";
export default function RootLayout() {
  return (
    <>
      <Stack screenOptions={{ headerShown: false }} />
      <Mount />
    </>
  );
}
