import { Stack } from "expo-router";
import { Mount } from "./components/Mount";
import React from "react";
import { StripeWrapper } from "./lib/stripeContext";

export default function RootLayout() {
  console.log("RootLayout");
  return (
    <>
      <Mount />
      <StripeWrapper>
        <Stack>
          <Stack.Screen name="index" options={{ headerShown: false }} />
        </Stack>
      </StripeWrapper>
    </>
  );
}