import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Image,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useState } from "react";
import { Order } from "@zorgo/shared";
import { setOrderInQuestion, printReceipt } from "@zorgo/shared";
import { Ionicons } from "@expo/vector-icons";
import { useCompleteOrder } from "@zorgo/shared";
import useOrderStore from "@zorgo/shared/store/OrderStore";
import { format } from "date-fns";

const ZORGO_PURPLE = "rgb(153,67,233)";
const FADED_ZORGO_PURPLE = "rgb(175, 126, 221)";

const OrderSummary = ({ order }: { order: Order }) => {
  const selectedDate = useOrderStore((state) => state.selectedDate);
  const isActiveOrder = order.order_status === 1 && !selectedDate;

  let subTotal = order.items.reduce((sum, item) => {
    const basePrice = Number(item.price) || 0;
    const componentsTotal =
      item.components?.reduce(
        (sum, component) =>
          sum + (component.is_base ? 0 : component.upcharge || 0),
        0
      ) || 0;
    return sum + (basePrice + componentsTotal) * item.quantity;
  }, 0);

  const total = subTotal * 1.06;

  return (
    <View style={styles.container}>
      <View
        style={
          isActiveOrder ? styles.activeOrderHeader : styles.inactiveOrderHeader
        }
      >
        {/* left side of header */}
        <View style={styles.headerLeft}>
          <Text style={styles.name}>
            {order.customer.first_name + " " + order.customer.last_name}
          </Text>

          {isActiveOrder ? (
            <Text style={styles.dueWarning}>
              {"Due at " + format(new Date(order.time_placed!), "h:mm a")}
            </Text>
          ) : (
            <View>
              <Text className="font-bold text-white">Past Order</Text>
              <Text style={styles.dueWarning}>
                Completed at {format(new Date(order.time_placed!), "MM/d/yy h:mm a ")}
              </Text>
            </View>
          )}

          <Text style={styles.dueWarning}>
            {order.customer.phone.replace(
              /(\d{3})(\d{3})(\d{4})/,
              "($1) $2-$3"
            )}
          </Text>
          <Text style={styles.dueWarning}>Order Number #{order.order_id}</Text>
        </View>

        {/* right side of header */}
        <View
          style={{
            alignItems: "center",
            display: "flex",
            flexDirection: "row",
            gap: 10,
          }}
        >
          {isActiveOrder && (
            <TouchableOpacity
              style={styles.printButton}
              onPress={() => {
                setOrderInQuestion(order);
                setTimeout(() => {
                  printReceipt();
                }, 2000);
              }}
            >
              <Ionicons name="print-outline" size={24} color="white" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <View style={styles.content}>
        {order.items.map((item, index) => (
          <View style={{ marginBottom: 20, flexDirection: "row" }} key={index}>
            <Text style={styles.itemCount}>{item.quantity}</Text>

            <View style={{ flex: 1 }}>
              <Text style={styles.itemName}>{item.name}</Text>
              {/* <Text style={styles.itemName}>${(item.price! / 100).toFixed(2)}</Text> */}

              {/* Display selected components if any */}
              {item.components && item.components.length > 0 && (
                <View style={{ marginLeft: 10, flex: 1 }}>
                  {item.components.map((component, compIndex) => (
                    <Text key={compIndex} style={styles.itemComponent}>
                      • {component.name + " "}
                      {component.upcharge ? (
                        <Text style={styles.componentPrice}>
                          {" "}
                          +${(component.upcharge / 100).toFixed(2)}
                        </Text>
                      ) : (
                        <Text style={styles.componentPrice}>
                          {" "}
                          +${(0).toFixed(2)}
                        </Text>
                      )}
                    </Text>
                  ))}

                  {item.notes && (
                    <Text style={styles.itemSpec}>{item.notes}</Text>
                  )}
                </View>
              )}
            </View>
          </View>
        ))}
      </View>
      <Text style={styles.orderTotal}>
        {"$" + (Number(total) / 100).toFixed(2)}
      </Text>

      {order.order_status === 1 && (
        <TouchableOpacity
          style={styles.orderCompleteButton}
          onPress={() => {
            useCompleteOrder(order.order_id);
          }}
        >
          <Text style={styles.orderCompleteButtonText}>Complete Order</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: "rgb(255,255,255)",
    borderColor: "rgba(0,0,0,0.2)",
    borderWidth: 0,
    padding: 0,
    borderRadius: 30,
    margin: 20,

    overflow: "hidden",
    flex: 1,
    elevation: 10,
  },

  content: {
    padding: 20,
    flex: 1,
  },

  activeOrderHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: ZORGO_PURPLE,
    padding: 20,
    borderRadius: 0,
  },
  inactiveOrderHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: FADED_ZORGO_PURPLE,
    padding: 20,
    borderRadius: 0,
  },
  printButton: {
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    marginRight: 15,
    color: "white",
    elevation: 20,
  },

  headerLeft: {
    flex: 1,
  },

  orderTypeImage: {
    width: 35,
    height: 35,
  },

  orderTypeLabel: {
    color: "white",
    fontSize: 16,
  },

  name: {
    fontSize: 22,
    fontWeight: 600,
    color: "white",
  },
  dueWarning: {
    color: "white",
  },
  time: {
    fontWeight: 600,
    fontSize: 16,
    color: "rgb(50,50,50)",
  },

  itemCount: {
    fontSize: 20,
    fontWeight: 700,
    marginRight: 10,
    color: "rgb(50,50,50)",
  },

  itemName: {
    fontSize: 20,
    fontWeight: 600,
    color: "rgb(50,50,50)",
    marginBottom: 10,
  },

  itemSpec: {
    fontSize: 15,
    fontWeight: 300,
    color: "rgb(50,50,50)",
  },

  itemComponent: {
    fontSize: 14,
    fontWeight: 400,
    color: "rgb(100,100,100)",
    marginTop: 2,
  },

  componentPrice: {
    fontSize: 12,
    fontWeight: 500,
    color: ZORGO_PURPLE,
  },

  orderTotal: {
    fontSize: 30,
    textAlign: "right",
    margin: 20,
    fontWeight: 700,
    color: "rgb(50,50,50)",
  },
  orderCompleteButton: {
    backgroundColor: ZORGO_PURPLE,
    padding: 10,
    borderRadius: 10,
    margin: 20,
    color: "white",
    fontSize: 16,
    fontWeight: 600,
    elevation: 20,
  },
  orderCompleteButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: 600,
    textAlign: "center",
  },
});

export default OrderSummary;
