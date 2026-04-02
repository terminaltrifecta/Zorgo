import { Tabs } from "expo-router";
import BottomNavbar from "../components/BottomNavbar";

export default function TabsLayout() {
    return (
        <Tabs
            tabBar={(props: any) => <BottomNavbar {...props} />}
            screenOptions={{ headerShown: false }}
        >
            <Tabs.Screen name="index" />
            <Tabs.Screen name="settings" />
            <Tabs.Screen name="menu" />
        </Tabs>
    );
}
