import { StyleSheet, View, ScrollView } from "react-native";
import React from "react";
import Navbar from "./components/Navbar";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import AccountSettingsPage from "@zorgo/native/pages/AccountSettingsPage";
import LocationSettingsPage from "@zorgo/native/pages/LocationSettingsPage";
import DevicesSettingsPage from "@zorgo/native/pages/DevicesSettingsPage";
import ReceiptsSettingsPage from "@zorgo/native/pages/ReceiptsSettingsPage";
import SettingsLayout from "@zorgo/native/components/mobile/SettingsPageComponents/SettingsLayout";
import SettingsList from "@zorgo/native/components/mobile/SettingsPageComponents/SettingsList";


export type SettingsPageId = "account" | "location" | "devices" | "receipts";

const SETTINGS_PAGES: Array<{
  id: SettingsPageId;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  component: React.FC;
}> = [
    { id: "account", label: "Account", icon: "person-circle", component: AccountSettingsPage },
    { id: "location", label: "Location", icon: "business", component: LocationSettingsPage },
    { id: "devices", label: "Devices", icon: "print", component: DevicesSettingsPage },
    { id: "receipts", label: "Receipts", icon: "receipt", component: ReceiptsSettingsPage },
  ];

export default function Index() {
  const { page } = useLocalSearchParams<{ page?: string }>();
  const isSettingsPageId = (value: string | undefined): value is SettingsPageId =>
    value === "account" ||
    value === "location" ||
    value === "devices" ||
    value === "receipts";

  const [selectedId, setSelectedId] = React.useState<SettingsPageId>(() =>
    isSettingsPageId(page) ? page : "account"
  );

  React.useEffect(() => {
    if (isSettingsPageId(page) && page !== selectedId) {
      setSelectedId(page);
    }
  }, [page, selectedId]);

  const Active =
    SETTINGS_PAGES.find((p) => p.id === selectedId)?.component || AccountSettingsPage;

  return (
    <View style={styles.body}>
      <Navbar onOrders={false} />
      <View style={styles.main}>
        <View style={{ flex: 1, padding: 30 }}>
          <SettingsLayout
            left={
              <SettingsList
                items={SETTINGS_PAGES}
                selectedId={selectedId}
                onSelect={(id) => setSelectedId(id as SettingsPageId)}
              />
            }
            right={
              <ScrollView
                nestedScrollEnabled
                contentContainerStyle={{ paddingBottom: 140, flexGrow: 1 }}
              >
                <Active />
              </ScrollView>
            }
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
    backgroundColor: "rgb(237,237,237)",
  },
  main: {
    flex: 1,
  },

  twoCol: {
    width: "100%",
    alignItems: "flex-start",
  },
});
