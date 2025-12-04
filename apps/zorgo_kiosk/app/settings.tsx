import React from "react";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "@zorgo/native/components/Image";
import { View, StyleSheet, TouchableOpacity, ScrollView } from "react-native";
import ReaderSettingsPage from "@zorgo/native/pages/ReaderSettingsPage";
import AccountSettingsPage from "@zorgo/native/pages/AccountSettingsPage";
import LocationSettingsPage from "@zorgo/native/pages/LocationSettingsPage";
import SettingsLayout from "@zorgo/native/components/mobile/SettingsPageComponents/SettingsLayout";
import SettingsList from "@zorgo/native/components/mobile/SettingsPageComponents/SettingsList";


type SettingsPageId =
  | "terminal"
  | "account"
  | "location"

const SETTINGS_PAGES: Array<{
  id: SettingsPageId;
  label: string;
  icon: string;
  component: React.FC;
}> = [
    {
      id: "terminal",
      label: "Reader",
      icon: "bluetooth",
      component: ReaderSettingsPage,
    },
    {
      id: "account",
      label: "Account",
      icon: "person-circle",
      component: AccountSettingsPage,
    },
    {
      id: "location",
      label: "Location",
      icon: "business",
      component: LocationSettingsPage,
    },
  ];

export default function Settings() {
  const router = useRouter();
  const [selectedId, setSelectedId] = React.useState<SettingsPageId>("terminal");

  const ActivePage =
    SETTINGS_PAGES.find((page) => page.id === selectedId)?.component ||
    ReaderSettingsPage;

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.dismissTo("/")}
          style={styles.backButton}
          activeOpacity={0.8}
        >
          <Image
            className="w-[30px] h-[30px]"
            source={require("./assets/images/back.png")}
          />
        </TouchableOpacity>
      </View>

      <View style={styles.contentContainer}>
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
              contentContainerStyle={styles.scrollContent}
            >
              <ActivePage />
            </ScrollView>
          }
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#ffffff",
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 8,
  },
  backButton: {
    width: 60,
    height: 60,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgb(75,75,100)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 10,
  },
  contentContainer: {
    flex: 1,
    paddingHorizontal: 32,
    paddingBottom: 32,
  },
  scrollContent: {
    paddingBottom: 120,
    flexGrow: 1,
  },
});
