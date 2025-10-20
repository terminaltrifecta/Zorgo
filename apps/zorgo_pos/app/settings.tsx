import {
  StyleSheet,
  Text,
  TouchableOpacity,
  FlatList,
  View,
  ScrollView,
  Switch,
} from "react-native";
import React from "react";
import Navbar from "./components/Navbar";
import UserBlock from "./components/UserBlock";
import PrinterSummary from "./components/PrinterSummary";
import {
  useSignIn,
  useSignOut,
  useGetUser,
  useGetLocations,
  useSelectedLocation,
  useSetSelectedLocation,
  PrinterStore,
  useGetError,
  useGetPrinters,
  useGetSelectedPrinters,
  useGetStatus,
  useGetPrinterWidth,
  useSetPrinterWidth,
  useGetPrinterDPI,
  useGetPaperWidthMM,
  useSetPrinterDPI,
  useSetPaperWidthMM,
  useSetScaleFactor,
  useGetScaleFactor,
  useSessionStore,
} from "@zorgo/shared";
import LocationSelect from "./components/LocationSelect";
import SettingsTextInput from "./components/SettingsTextInput";

const ZORGO_PURPLE = "rgb(153,67,233)";

export default function Index() {
  const user = useGetUser();

  const signIn = useSignIn();
  const signOut = useSignOut();

  const locations = useGetLocations();
  const selectedLocation = useSelectedLocation();
  const setSelectedLocation = useSetSelectedLocation();

  const discoveredPrinters = useGetPrinters();
  const selectedPrinters = useGetSelectedPrinters();

  const forceClose = useSessionStore((state) => state.forceClose);
  const setForceClose = useSessionStore((state) => state.setForceClose);

  const status = useGetStatus();
  const error = useGetError();
  const printerWidth = useGetPrinterWidth();
  const printerDPI = useGetPrinterDPI();
  const paperWidthMM = useGetPaperWidthMM();
  const scaleFactor = useGetScaleFactor();

  return (
    <ScrollView style={styles.body} nestedScrollEnabled={true}>
      <Navbar onOrders={false} />
      <View style={styles.main}>
        <View style={{ padding: 30 }}>
          <View style={styles.header}>
            <View style={styles.bar}></View>
            <Text style={styles.headerText}>Accounts</Text>
          </View>
          {user ? (
            <UserBlock name={user.email ?? ""} signedIn onPress={signOut} />
          ) : (
            <UserBlock name="Sign In" signedIn={false} onPress={signIn} />
          )}
          <View style={styles.header}>
            <View style={styles.bar}></View>
            <Text style={styles.headerText}>Force Close</Text>
          </View>

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              paddingVertical: 8,
            }}
          >
            <Switch
              trackColor={{
                false: "rgb(200,200,200)",
                true: "rgb(153,67,233)",
              }}
              thumbColor={forceClose ? "rgb(153,67,233)" : "rgb(255,255,255)"}
              onValueChange={setForceClose}
              value={forceClose ?? false}
            />
            <Text style={{ fontSize: 16, color: "rgb(50,50,50)" }}>
              Force Close
            </Text>
          </View>

          <View style={{ height: 40 }}></View>
          <View style={styles.header}>
            <View style={styles.bar}></View>
            <Text style={styles.headerText}>Location Select</Text>
          </View>
          {user ? (
            <FlatList
              data={locations}
              scrollEnabled={false}
              keyExtractor={(item) => item.location_id?.toString() || ""}
              renderItem={({ item }) => {
                const isSelected =
                  item.location_id === selectedLocation.location_id;
                return (
                  <LocationSelect
                    name={item.name}
                    selected={isSelected}
                    onPress={() => {
                      setSelectedLocation(item);
                    }}
                  />
                );
              }}
            />
          ) : (
            <Text>Sign In to see locations</Text>
          )}
          <View style={{ height: 40 }}></View>
          <View style={styles.header}>
            <View style={styles.bar}></View>
            <Text style={styles.headerText}>Devices</Text>
          </View>
          <FlatList
            data={discoveredPrinters}
            scrollEnabled={false}
            renderItem={({ item, index }) => {
              const isSelected = selectedPrinters.some(
                (printer) =>
                  printer.connectionSettings.identifier ===
                  item.connectionSettings.identifier
              );
              return (
                <TouchableOpacity
                  key={index}
                  onPress={() => {
                    PrinterStore.setState({ selectedPrinters: [item] });
                    console.log("Selected printer:", item.information?.model);
                  }}
                  style={{
                    backgroundColor: isSelected
                      ? "rgba(153, 67, 233, 0.1)"
                      : "transparent",
                    borderRadius: 8,
                    marginVertical: 2,
                  }}
                >
                  <PrinterSummary
                    name={item.information?.model ?? "Unknown Printer"}
                    connected={isSelected}
                  />
                  {isSelected && (
                    <View
                      style={{
                        position: "absolute",
                        right: 16,
                        top: "50%",
                        marginTop: -8,
                      }}
                    >
                      <Text style={{ color: ZORGO_PURPLE, fontSize: 12 }}>
                        Selected
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            }}
          />

          <View style={{ height: 40 }}></View>
          <View style={styles.header}>
            <View style={styles.bar}></View>
            <Text style={styles.headerText}>
              Printer Debug - Touching may break receipts
            </Text>
          </View>
          {/* debug functions we should get rid of once we perfect printing algorithm */}
          <LocationSelect
            name={"Status: " + status}
            selected={false}
            onPress={() => {}}
          />
          <LocationSelect
            name={"Error: " + error}
            selected={false}
            onPress={() => {}}
          />
          <SettingsTextInput
            name={"Printer Width input (Default 160)"}
            keyboardType="numeric"
            detail={printerWidth.toString()}
            onValueChange={(newValue) => {
              useSetPrinterWidth(Number(newValue));
            }}
          />
          <SettingsTextInput
            name={"Printer DPI input (Default 300)"}
            keyboardType="numeric"
            detail={printerDPI.toString()}
            onValueChange={(newValue) => {
              useSetPrinterDPI(Number(newValue));
            }}
          />
          <SettingsTextInput
            name={"Paper Width MM input (Default 20)"}
            keyboardType="numeric"
            detail={paperWidthMM.toString()}
            onValueChange={(newValue) => {
              useSetPaperWidthMM(Number(newValue));
            }}
          />
          <SettingsTextInput
            name={"Scale Factor input (Default 0.8)"}
            keyboardType="numeric"
            detail={scaleFactor.toString()}
            onValueChange={(newValue) => {
              useSetScaleFactor(Number(newValue));
            }}
          />
          {selectedPrinters.length > 0 && (
            <LocationSelect
              name={`Clear Selection (${selectedPrinters[0]?.information?.model})`}
              selected={false}
              onPress={() => {
                PrinterStore.setState({ selectedPrinters: [] });
                console.log("Cleared printer selection");
              }}
            />
          )}
        </View>
      </View>
    </ScrollView>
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

  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
  },
  bar: {
    backgroundColor: ZORGO_PURPLE,
    height: 30,
    width: 4,
    borderRadius: 20,
    marginTop: 4,
    marginRight: 10,
  },
  headerText: {
    fontSize: 24,
    fontWeight: 700,
    color: "rgb(50,50,50)",
  },
});
