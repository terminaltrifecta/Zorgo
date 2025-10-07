import { Stack } from "expo-router";
import "../global.css";
import { Mount } from "./components/Mount";
import usePrintStore from "./store/slices/printer";
import { Platform } from "react-native";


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
