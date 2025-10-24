import { StyleSheet, View, ScrollView } from "react-native";
import React from "react";
import Navbar from "./components/Navbar";
import SettingsLayout from "./components/settings/SettingsLayout";
import SettingsList from "./components/settings/SettingsList";
import { Ionicons } from "@expo/vector-icons";
import AccountSettingsPage from "./settingsPages/AccountSettingsPage";
import LocationSettingsPage from "./settingsPages/LocationSettingsPage";
import DevicesSettingsPage from "./settingsPages/DevicesSettingsPage";
import ReceiptsSettingsPage from "./settingsPages/ReceiptsSettingsPage";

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
  const [selectedId, setSelectedId] = React.useState<SettingsPageId>("account");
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
