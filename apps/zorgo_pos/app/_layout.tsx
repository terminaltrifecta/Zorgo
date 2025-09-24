import { Stack } from "expo-router";
import "../global.css";
import MountServices from "./components/MountServices";
import usePrintStore from "./store/slices/printer";

// Default initializations go here
usePrintStore.getState().initializePrinters();
usePrintStore.getState().initializeReceipts();

export const unstable_settings = {
  initialRouteName: "index",
};

export default function RootLayout() {
  return <>
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
    </Stack>
    <MountServices />
  </>
}
