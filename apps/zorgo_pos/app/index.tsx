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
import { Link } from "expo-router";
import { Platform } from "react-native";
import { useGetForceClose, useGetSelectedLocation, useSetForceClose } from "./store/slices/session";


import TwoOptionDropdown from "./components/TwoOptionDropdown";
import CalendarModal from "./components/CalendarModal";
import { useGetOrders } from "./store/slices/orders";
import { SafeAreaProvider } from "react-native-safe-area-context";

if (Platform.OS !== "web") {
  ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
}

// move this into global constants at monorepo level eventually pls
const ZORGO_PURPLE = "rgb(153,67,233)";

export default function Index() {
  const orders = useGetOrders();
  const forceClose = useGetForceClose();
  const setForceClose = useSetForceClose();

  // states for calendar
  const today = new Date();
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [dateMonth, setDateMonth] = useState(today.getMonth() + 1);
  const [dateDay, setDateDay] = useState(today.getDate());
  const [dateYear, setDateYear] = useState(today.getFullYear());

  // states and values for the two dropdowns
  const [onlineDropdownOpen, setOnlineDropdownOpen] = useState(false);
  const [isRestaurantOpen, setIsRestaurantOpen] = useState(!forceClose);
  const onlineValues = ["Accepting Orders", "Force Close"]

  const [viewActiveOrders, setViewActiveOrders] = useState(true);
  const [viewActiveOrdersDropdown, setViewActiveOrdersDropdown] = useState(false);
  const activeOrderOptions = ["Active Orders", "Past Orders"]

  // Sync Zustand store → local state (inverted: forceClose=true means restaurant closed)
  useEffect(() => {
    setIsRestaurantOpen(!forceClose);
  }, [forceClose]);

  // Sync local state → Zustand store (inverted: isRestaurantOpen=true means forceClose=false)
  useEffect(() => {
    setForceClose(!isRestaurantOpen);
  }, [isRestaurantOpen, setForceClose]);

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
          <TouchableOpacity style={styles.dropdown} onPress={() => setOnlineDropdownOpen(!onlineDropdownOpen)}>
            <Text style={styles.dropdownText}>
              {isRestaurantOpen ? onlineValues[0] : onlineValues[1]}
            </Text>
            <Image
              style={{ width: 20, height: 20 }}
              source={require("../assets/images/down-icon.png")}
            ></Image>
          </TouchableOpacity>
          <TwoOptionDropdown
            dropdownOpen={onlineDropdownOpen}
            setDropdownOpen={setOnlineDropdownOpen}
            selectedItem={isRestaurantOpen ?? false}
            setSelectedItem={setIsRestaurantOpen}
            option1={onlineValues[0]}
            option2={onlineValues[1]}
          />

          <TouchableOpacity style={styles.dropdown} onPress={() => setViewActiveOrdersDropdown(!viewActiveOrdersDropdown)}>
            <Text style={styles.dropdownText}>
              {viewActiveOrders ? activeOrderOptions[0] : activeOrderOptions[1]}
            </Text>
            <Image
              style={{ width: 20, height: 20 }}
              source={require("../assets/images/down-icon.png")}
            ></Image>
          </TouchableOpacity>
          <TwoOptionDropdown
            dropdownOpen={viewActiveOrdersDropdown}
            setDropdownOpen={setViewActiveOrdersDropdown}
            selectedItem={viewActiveOrders}
            setSelectedItem={setViewActiveOrders}
            option1={activeOrderOptions[0]}
            option2={activeOrderOptions[1]}
          />

          
          <TouchableOpacity style={styles.dropdown} onPress={() => setCalendarOpen(!calendarOpen)}>
            <Image
              style={{ width: 30, height: 30, marginRight:10}}
              source={require("../assets/images/calendar-icon.png")}
            ></Image>

            <Text style={styles.dropdownText}>
              {dateMonth}/{dateDay}/{dateYear}
            </Text>
          </TouchableOpacity>

          <CalendarModal
            calendarOpen={calendarOpen}
            setCalendarOpen={setCalendarOpen}
            setDateMonth={setDateMonth}
            setDateYear={setDateYear}
            setDateDay={setDateDay}
            startMonth={today.getMonth()+1}
            startDay={today.getDate()}
            startYear={today.getFullYear()}
          />


          


        </View>

        {/* commented out orders page button
        <Link href={"/menu"}>
          <View
            style={[
              styles.navElement,
              {
                backgroundColor: ZORGO_PURPLE,
                paddingLeft: 50,
                paddingRight: 50,
              },
            ]}
          >
            <Image
              style={{ width: 35, height: 35 }}
              source={require("../assets/images/plus-icon.png")}
            />
          </View>
        </Link>
        */}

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
            data={viewActiveOrders ? (
              orders
                .slice()
                .filter(orders => orders.order_status === 1)
                .sort((a, b) => b.order_id - a.order_id))
              : orders
                .filter(orders => orders.order_status !== 1)
                .slice()
                .sort((a, b) => b.order_id - a.order_id)
            }
            keyExtractor={(item) => item.order_id.toString()}
            renderItem={({ item }) => {
              return <OrderSummary order={item} activeOrder={viewActiveOrders} />;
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
