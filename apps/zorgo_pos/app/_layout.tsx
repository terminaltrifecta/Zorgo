import { Stack } from "expo-router";
import AppInitializer from "./components/AppInitializer";

export default function RootLayout() {
  return (
    <AppInitializer>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
      </Stack>
    </AppInitializer>
  );
}
