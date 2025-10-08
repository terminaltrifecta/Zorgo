import { Stack } from "expo-router";
import "../global.css";
import { Mount } from "./components/Mount";
import { Platform } from "react-native";
import Receipt from "./components/Receipt";

export const unstable_settings = {
  initialRouteName: "index",
};

export default function RootLayout() {
  return (
    <>

      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
      </Stack>
      <Mount />
    </>
  );
}
