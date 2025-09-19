import { Stack } from "expo-router";
import "../global.css";
import MountServices from "./components/MountServices";
import { TerminalProvider } from "./components/TerminalProvider";

export const unstable_settings = {
  initialRouteName: "index",
};

export default function RootLayout() {
  return (
    <TerminalProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
      </Stack>
      <MountServices />
    </TerminalProvider>
  );
}
