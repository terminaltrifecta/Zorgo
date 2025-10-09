import {
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  FlatList,
  View,
  TextInput,
  Image,
  Modal,
} from "react-native";
import { useState, useEffect } from "react";
import SidePanel from "./components/SidePanel";
import OrderSummary from "./components/OrderSummary";
import Navbar from "./components/Navbar";
import * as ScreenOrientation from "expo-screen-orientation";
import { Link, Href } from "expo-router";
import { Platform } from "react-native";
import "../global.css";

// Only lock orientation on native platforms, not web
if (Platform.OS !== "web") {
  ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
}

const ZORGO_PURPLE = "rgb(153,67,233)";

import { useGetOrders } from "./store/slices/orders";
import Receipt from "./components/Receipt";
import usePrinterStore from "./store/slices/printer";
// dummy data

export default function Index() {
  const orders = useGetOrders();
  const receiptTemplate = usePrinterStore((state) => state.receiptTemplates[0]);
  const [modalVisible, setModalVisible] = useState(false);

  const handleRenderReceipt = () => {
    console.log("=== DEBUG: Receipt Modal ===");
    console.log("orders.length:", orders.length);

    if (orders.length > 0) {
      console.log("orders[0]:", orders[0]);
      console.log("orders[0].items:", orders[0].items);
    } else {
      console.log("No orders available");
    }
    console.log("receiptTemplate:", receiptTemplate);

    setModalVisible(true);
  };



  return (
    <SafeAreaView style={styles.body}>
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

        {/* 

        // commented out non functional buttons for now

        <View style={[styles.navElement, styles.middleBar]}>
          
          <TouchableOpacity
            style={styles.dropdown}
            onPress={handleRenderReceipt}
          >
            <Text style={styles.dropdownText}>Render Receipt</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.dropdown}>
            <Text style={styles.dropdownText}>Online</Text>
            <Image
              style={{ width: 20, height: 20 }}
              source={require("../assets/images/down-icon.png")}
            ></Image>
          </TouchableOpacity>

          <TouchableOpacity style={styles.dropdown}>
            <Text style={styles.dropdownText}>Ongoing</Text>
            <Image
              style={{ width: 20, height: 20 }}
              source={require("../assets/images/down-icon.png")}
            ></Image>
          </TouchableOpacity>

          <TouchableOpacity style={styles.dropdown}>
            <Image
              style={{ width: 30, height: 30 }}
              source={require("../assets/images/calendar-icon.png")}
            ></Image>
          </TouchableOpacity>
          {}
           
        </View>

        {/* 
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
            data={orders
              .slice()
              .sort((a, b) => b.order_id - a.order_id) // Sort by order_id descending (newest first)
            }
            keyExtractor={(item) => item.order_id.toString()}
            renderItem={({ item }) => {
              return <OrderSummary {...item} />;
            }}
          />
        </View>
      </View>

      {/* Modal to display captured receipt */}
      {/* 
      <Modal
        visible={modalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Receipt Preview</Text>
            {orders.length > 0 ? (
              <Receipt order={orders[0]} receiptTemplate={receiptTemplate} />
            ) : (
              <View>
                <Text>Debug Info:</Text>
                <Text>Orders length: {orders.length}</Text>
                <Text>No orders available for receipt preview</Text>
              </View>
            )}
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setModalVisible(false)}
            >
              <Text style={styles.closeButtonText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      */}
    </SafeAreaView>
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
