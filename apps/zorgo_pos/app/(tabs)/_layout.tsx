import { Tabs } from "expo-router";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import BottomNavbar from "../components/BottomNavbar";

export default function TabsLayout() {
    return (
        <GestureHandlerRootView style={{ flex: 1 }}>
            <Tabs
                tabBar={(props: any) => <BottomNavbar {...props} />}
                screenOptions={{ headerShown: false }}
            >
                <Tabs.Screen name="index" />
                <Tabs.Screen name="settings/index" />
                <Tabs.Screen name="menu/index" />
                <Tabs.Screen name="inventory/index" />
            </Tabs>
        </GestureHandlerRootView>
    );
}
