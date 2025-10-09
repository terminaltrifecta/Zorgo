import { SafeAreaView, StyleSheet, Text, TouchableOpacity, FlatList, View, TextInput, Image, ScrollView } from "react-native";
import { Link } from "expo-router";
import { useFonts, Poppins_400Regular, Poppins_600SemiBold, Poppins_800ExtraBold } from "@expo-google-fonts/poppins";
import { useState, useEffect } from "react";
import Navbar from "./components/Navbar";
import UserBlock from "./components/UserBlock";
import PrinterSummary from "./components/PrinterSummary";
import { useSignIn, useSignOut, useGetUser, useGetLocations, useFetchLocations, useSelectedLocation, useSetSelectedLocation } from "./store/slices/session";
import PrintStore, { useGetError, useGetPrinters, useGetSelectedPrinters, useGetStatus, initializeManager, discoverPrinters, printReceipt, setOrderInQuestion, useGetOrderInQuestion, useGetPrinterWidth, useSetPrinterWidth, useGetPrinterDPI, useGetPaperWidthMM, useSetPrinterDPI, useSetPaperWidthMM, useSetScaleFactor, useGetScaleFactor } from "./store/slices/printer";
import LocationSelect from "./components/LocationSelect";
import { useGetOrders } from "./store/slices/orders";
import SettingsTextInput from "./components/SettingsTextInput";

const ZORGO_PURPLE = "rgb(153,67,233)";

// dummy data
const users = ["Michael Jordan", "Barry Allen", "John Smith"];
const printers = [
  { name: "Printer 1", connected: true },
  { name: "Printer 2", connected: true },
  { name: "Printer 3", connected: false }
]

export default function Index() {
  const user = useGetUser();
  const signIn = useSignIn();
  const signOut = useSignOut();
  const locations = useGetLocations();
  const fetchLocations = useFetchLocations();
  const selectedLocation = useSelectedLocation();
  const setSelectedLocation = useSetSelectedLocation();
  const discoveredPrinters = useGetPrinters();
  const selectedPrinters = useGetSelectedPrinters();
  const [current, setCurrent] = useState(0);
  const status = useGetStatus();
  const error = useGetError();
  const orders = useGetOrders();
  const randomOrder = orders[0] ?? { order_id: 0 };
  const orderInQuestion = useGetOrderInQuestion() ?? { order_id: 0 };
  const printerWidth = useGetPrinterWidth();
  const printerDPI = useGetPrinterDPI();
  const paperWidthMM = useGetPaperWidthMM();
  const scaleFactor = useGetScaleFactor();


  const notSignedIn = [];
  for (let i = 0; i < users.length; i++) {
    if (i == current) continue;
    notSignedIn.push(users[i]);
  }


  return (
    <ScrollView style={styles.body}>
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

          <View style={{ height: 40 }}></View>

          <View style={styles.header}>
            <View style={styles.bar}></View>
            <Text style={styles.headerText}>Location Select</Text>
          </View>

          {user ? (
            <FlatList
              data={locations}
              keyExtractor={(item) => item.location_id?.toString() || ""}
              renderItem={({ item }) => {
                const isSelected = item.location_id === selectedLocation.location_id;
                return <LocationSelect name={item.name} selected={isSelected} onPress={() => { setSelectedLocation(item) }} />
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
            renderItem={({ item, index }) => {
              const isSelected = selectedPrinters.some((printer) => printer.connectionSettings.identifier === item.connectionSettings.identifier);
              return (
                <TouchableOpacity
                  key={index}
                  onPress={() => {
                    // Select this printer as the preferred printer
                    PrintStore.setState({ selectedPrinters: [item] });
                    console.log("Selected printer:", item.information?.model);
                  }}
                  style={{
                    backgroundColor: isSelected ? 'rgba(153, 67, 233, 0.1)' : 'transparent',
                    borderRadius: 8,
                    marginVertical: 2,
                  }}
                >
                  <PrinterSummary
                    name={item.information?.model ?? "Unknown Printer"}
                    connected={isSelected}
                  />
                  {isSelected && (
                    <View style={{ position: 'absolute', right: 16, top: '50%', marginTop: -8 }}>
                      <Text style={{ color: ZORGO_PURPLE, fontSize: 12 }}>Selected</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            }} />


          <View style={{ height: 40 }}></View>

          <View style={styles.header}>
            <View style={styles.bar}></View>
            <Text style={styles.headerText}>Printer Debug</Text>
          </View>
          <LocationSelect name={"Status: " + status} selected={false} onPress={() => { }} />
          <LocationSelect name={"Error: " + error} selected={false} onPress={() => { }} />
          <SettingsTextInput name={"Printer Width input"} keyboardType="numeric" detail={printerWidth.toString()} onValueChange={(newValue) => {
            useSetPrinterWidth(Number(newValue));
          }} />
          <SettingsTextInput name={"Printer DPI input"} keyboardType="numeric" detail={printerDPI.toString()} onValueChange={(newValue) => {
            useSetPrinterDPI(Number(newValue));
          }} />
          <SettingsTextInput name={"Paper Width MM input"} keyboardType="numeric" detail={paperWidthMM.toString()} onValueChange={(newValue) => {
            useSetPaperWidthMM(Number(newValue));
          }} />
          <SettingsTextInput name={"Scale Factor input"} keyboardType="numeric" detail={scaleFactor.toString()} onValueChange={(newValue) => {
            useSetScaleFactor(Number(newValue));
          }} />

          {
            selectedPrinters.length > 0 && (
              <LocationSelect
                name={`Clear Selection (${selectedPrinters[0]?.information?.model})`}
                selected={false}
                onPress={() => {
                  PrintStore.setState({ selectedPrinters: [] });
                  console.log("Cleared printer selection");
                }}
              />
            )
          }



        </View>

      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
    backgroundColor: "rgb(237,237,237)"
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
    marginRight: 10
  },
  headerText: {
    fontSize: 24,
    fontWeight: 700,
    color: "rgb(50,50,50)",
  },
})
