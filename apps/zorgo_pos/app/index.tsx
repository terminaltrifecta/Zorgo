import "../global.css";
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  FlatList,
  View,
  Image,
} from "react-native";
import { useState, useEffect } from "react";
import OrderSummary from "./components/OrderSummary";
import * as ScreenOrientation from "expo-screen-orientation";
import { Href, Link } from "expo-router";
import { Platform } from "react-native";

import TwoOptionDropdown from "./components/TwoOptionDropdown";
import CalendarModal from "./components/CalendarModal";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { format, isSameDay, startOfDay } from "date-fns";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import { LocationStore } from "@zorgo/universal";

if (Platform.OS !== "web") {
  ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
}

// move this into global constants at monorepo level eventually pls
const ZORGO_PURPLE = "rgb(153,67,233)";

export default function Index() {

  // re render orders list when orders array change

  const orders = useOrderStore((state) => state.orders);
  const selectedDate = useOrderStore((state) => state.selectedDate);
  const user = LocationStore((state) => state.user);
  const selectedLocation = LocationStore((state) => state.selectedLocation);
  const hasSelectedLocation = (selectedLocation?.location_id ?? 0) > 0;

  useEffect(() => {
    console.log("user", user);
    console.log("selectedLocation", selectedLocation);
  }, [user, selectedLocation]);

  const [calendarOpen, setCalendarOpen] = useState(false);

  // states and values for the two dropdowns
  const [onlineDropdownOpen, setOnlineDropdownOpen] = useState(false);
  const onlineValues = ["Accepting Orders", "Force Close"];

  // If user is logged out OR no location is selected, show an explicit empty state on the Orders screen.
  if (!user || !hasSelectedLocation) {
    return (

      <View style={styles.main}>
        <View style={{ flex: 1, padding: 30, justifyContent: "center" }}>
          <View style={{ backgroundColor: "white", borderRadius: 20, padding: 24 }}>
            <Text style={{ fontSize: 22, fontWeight: 700, color: "rgb(50,50,50)" }}>
              {!user ? "You’re signed out" : "No location selected"}
            </Text>
            <Text style={{ marginTop: 10, fontSize: 16, color: "rgb(90,90,90)" }}>
              {!user
                ? "Sign in to load yours locations and orders."
                : "Select a location to start receiving orders."}
            </Text>

            <Link href={"/menu"}><Text>Jump to menu</Text></Link>
            <Link style={{padding:10,backgroundColor:"red"}} href={"/payment" as Href}><Text>Jump to payment</Text></Link>
            

            <View style={{ flexDirection: "row", gap: 12, marginTop: 18 }}>
              <Link
                href={{
                  pathname: "/settings",
                  params: { page: !user ? "account" : "location" },
                }}
                asChild
              >
                <TouchableOpacity
                  style={{
                    backgroundColor: ZORGO_PURPLE,
                    paddingHorizontal: 16,
                    paddingVertical: 10,
                    borderRadius: 10,
                  }}
                >
                  <Text style={{ color: "white", fontWeight: 700 }}>
                    {!user ? "Go to Sign In" : "Select Location"}
                  </Text>
                </TouchableOpacity>
              </Link>


            </View>
          </View>
        </View>
      </View>
    );
  }

  return (
    <SafeAreaProvider style={styles.body}>
      {/* Navbar */}
      <View style={styles.navbar}>
        <Link href={"/settings"}>
          <View style={styles.navElement}>
            <Image
              style={{ width: 35, height: 35 }}
              source={require("../assets/images/settings-cog-icon.png")}
            />
          </View>
        </Link>

        <View style={[styles.navElement, styles.middleBar]}>
          <TouchableOpacity
            style={styles.dropdown}
            onPress={() => setCalendarOpen(!calendarOpen)}
          >
            <Image
              style={{ width: 30, height: 30, marginRight: 10 }}
              source={require("../assets/images/calendar-icon.png")}
            />

            <Text style={styles.dropdownText}>
              {selectedDate
                ? format(selectedDate, "MM/dd/yyyy")
                : format(new Date(), "MM/dd/yyyy")}
            </Text>
          </TouchableOpacity>

          <CalendarModal
            calendarOpen={calendarOpen}
            setCalendarOpen={setCalendarOpen}
          />
        </View>

        <Link href={"/menu"}>
            <View style={[styles.navElement, {backgroundColor:"purple"}]}>
              <Text style={{fontSize:20, fontWeight:700, color:"white"}}>New Order</Text>
            </View>
        </Link>
      </View>

      <View style={styles.main}>
        <View
          style={{
            padding: 30,
            paddingTop: 0,
            paddingBottom: 0,
            flex: 1,
            borderRadius: 50,
          }}
        >
          <FlatList
            style={{ flex: 1 }}
            numColumns={2}
            data={orders}
            keyExtractor={(item) => item.order_id.toString()}
            renderItem={({ item }) => {
              return <OrderSummary order={item} />;
            }}
          />
        </View>
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
    backgroundColor: "rgb(245,245,245)",
  },

  navbar: {
    padding: 20,
    paddingTop: 40,
    paddingLeft: 50,
    paddingRight: 50,
    flexDirection: "row",
    alignItems: "center",
    borderColor: "rgba(0,0,0,0.1)",
    borderBottomWidth: 2,
  },

  navElement: {
    padding: 5,
    paddingLeft: 20,
    paddingRight: 20,
    backgroundColor: "white",
    borderRadius: 20,
    elevation: 10,
  },

  middleBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    flex: 1,
    marginLeft: 10,
    marginRight: 10,
  },

  dropdown: {
    flexDirection: "row",
    alignItems: "center",
    height: 35,
  },

  dropdownText: {
    fontSize: 20,
    marginRight: 10,
    fontWeight: 600,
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
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    backgroundColor: "white",
    borderRadius: 10,
    padding: 20,
    maxWidth: "80%",
    maxHeight: "80%",
    alignItems: "center",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 15,
  },
  receiptImage: {
    width: 300,
    height: 400,
    marginBottom: 15,
  },
  closeButton: {
    backgroundColor: ZORGO_PURPLE,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 5,
  },
  closeButtonText: {
    color: "white",
    fontWeight: "bold",
  },
});
