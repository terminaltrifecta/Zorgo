import { Text, View, StyleSheet } from "react-native";
import { Order } from "../interfaces";
import { useSelector } from "react-redux";
import { RootState } from "../redux/store";
import { OrderReceipt } from "../utils/ReceiptGen";

export default function Test() {
  const order: Order = {
    order_id: 414,
    items: [
      {
        ordered_item_id: 865,
        comments: null,
        quantity: 1,
        name: "Birria Tacos That are really good",
        price: 14,
        item_id: 316,
        category_id: 1,
        modifications: [],
      },
      {
        ordered_item_id: 866,
        comments: null,
        quantity: 1,
        name: "Carne Asada Quesadilla",
        price: 12,
        item_id: 293,
        category_id: 1,
        modifications: [],
      },
    ],
    customer: {
      customer_id: 191,
      name: "tasnim choudhury",
      phone_number: 1234567890,
    },
    time_placed: "2025-03-13T22:56:36.931165+00:00",
    time_requested: 20,
    location_id: 2,
    order_status_id: 2,
  };

  return <OrderReceipt order={order} />;
}
