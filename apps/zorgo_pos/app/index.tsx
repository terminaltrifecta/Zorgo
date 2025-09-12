import { SafeAreaView, StyleSheet, Text, TouchableOpacity, FlatList, View, TextInput, Image } from "react-native";
import { useState, useEffect } from "react";
import SidePanel from "./components/SidePanel";
import OrderSummary from "./components/OrderSummary";
import Navbar from "./components/Navbar";

const ZORGO_PURPLE = "rgb(153,67,233)";

import { useGetOrders } from "./store/slices/orders";
// dummy data 



export default function Index() {
  const orders = useGetOrders();
  return (




    <SafeAreaView style={styles.body}>
      <Navbar onOrders={true} />
      <View style={styles.main}>
        <View style={{ padding: 30 }}>

          <View style={styles.header}>
            <View style={styles.bar}></View>
            <Text style={styles.headerText}>Active Orders</Text>


          </View>

          <FlatList data={orders} renderItem={({ item, index }) => {
            return (
              <OrderSummary {...item} />
            );
          }} />

        </View>

      </View>
    </SafeAreaView>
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
