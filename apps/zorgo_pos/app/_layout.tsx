import { Stack } from "expo-router";
import "../global.css";
import MountServices from "./components/MountServices";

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
