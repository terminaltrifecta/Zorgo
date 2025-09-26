import { Stack } from "expo-router";
import "../global.css";
import MountServices from "./components/MountServices";
import usePrintStore from "./store/slices/printer";
import { Platform } from "react-native";

// Default initializations go here

usePrintStore.getState().initializeReceipts();

if (Platform.OS != "web") {
  usePrintStore.getState().initializePrinters();
}

export const unstable_settings = {
  initialRouteName: "index",
};

export default function RootLayout() {
  return (
    <>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
      </Stack>
      <MountServices />
    </>
  );
}
