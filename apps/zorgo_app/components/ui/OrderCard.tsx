import React, { useState } from "react";
import { View, TouchableOpacity, FlatList, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Order, OrderedItem } from "@/app/interfaces";
import { capitalizeWords, formatPhoneNumber } from "@/app/utils/utils";
import { DateTime } from "luxon";
import { setOrderStatus } from "@/app/redux/slices/orderSlice";
import { useAppDispatch } from "@/app/redux/hooks";
import { InteractionManager } from "react-native";
import ViewShot from "react-native-view-shot";
import { useDispatch } from "react-redux";
import { printImageThunk } from "@/app/redux/slices/printSlice";
import { OrderReceipt } from "@/app/utils/ReceiptGen";
import { useRef } from "react";
import { useEffect } from "react";

interface OrderCardProps {
  order: Order;
}

export function OrderCard({ order }: OrderCardProps) {
  const dispatch = useAppDispatch();
  const [expanded, setExpanded] = useState(false);
  const receiptRef = useRef<ViewShot>(null);
  const [toPrint, setToPrint] = useState(false);

  // When user taps “Print”
  const onPrintPress = () => setToPrint(true);

  useEffect(() => {
    // Only run the effect if we intend to print
    if (!toPrint) return;

    // Defer capture until interactions/animations are complete
    InteractionManager.runAfterInteractions(async () => {
      // Use optional chaining (?.) to safely access .capture
      // This checks if receiptRef.current exists AND if it has a capture method
      if (receiptRef.current?.capture) {
        try {
          const uri = await receiptRef.current.capture();

          if (uri) {
            dispatch(printImageThunk(uri));
          } else {
            console.error(
              "Receipt capture process completed but returned an empty URI."
            );
          }
        } catch (error) {
          console.error("Error capturing receipt view:", error);
        } finally {
          setToPrint(false);
        }
      } else {
        if (!receiptRef.current) {
          console.error(
            "Receipt component ref is not yet available when attempting capture."
          );
        } else {
          console.error(
            "Receipt component ref is available, but the 'capture' method is missing."
          );
        }
        setToPrint(false);
      }
    });
  }, [toPrint, dispatch, receiptRef]);

  const formattedDate = DateTime.fromISO(order.time_placed).toLocaleString(
    DateTime.DATETIME_SHORT
  );

  // Compute prices
  const subtotal = order.items.reduce((sum, item) => {
    const modificationPrice =
      item.modifications?.reduce(
        (modSum, modification) => modSum + modification.price! / 100,
        0
      ) || 0;
    return sum + (item.price + modificationPrice) * item.quantity;
  }, 0);
  const tax = subtotal * 0.06; // 6% MI sales tax
  const total = subtotal + tax;

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      className="bg-white rounded-lg shadow-md overflow-hidden border border-gray-200"
    >
      <View
        style={{
          position: "absolute",
          top: -5000,
          left: -5000,
          opacity: 0,
          pointerEvents: "none",
        }}
      >
        <ViewShot ref={receiptRef} options={{ format: "png", quality: 1.0 }}>
          <View style={{ backgroundColor: "white" }}>
            <OrderReceipt order={order} />
          </View>
        </ViewShot>
      </View>

      {/* Header */}
      <TouchableOpacity
        className="flex flex-row justify-between bg-purple-600 p-4"
        onPress={() => {
          setExpanded(!expanded);
        }}
        activeOpacity={0.8}
      >
        <View>
          <Text className="text-lg text-white font-semibold flex-row justify-between items-center mb-2">
            {capitalizeWords(
              `${order.customer.first_name} ${order.customer.last_name}`.trim()
            )}
          </Text>
          <View className="flex-row items-center">
            <Ionicons
              name="time-outline"
              size={14}
              color="#FFFFFF"
              className="mr-1.5"
            />
            <Text className="text-white text-sm">{formattedDate}</Text>
          </View>
          {order.customer.phone_number && (
            <Text className="text-white text-sm">
              {formatPhoneNumber(order.customer.phone_number)}
            </Text>
          )}
        </View>
        <Ionicons
          name="chevron-down"
          size={24}
          className={
            expanded ? "h-full rotate-180 text-white" : "h-full text-white"
          }
        ></Ionicons>
      </TouchableOpacity>

      <View
        className={
          expanded
            ? "text-center grid w-full h-14 font-bold text-white bg-purple-600"
            : "hidden"
        }
      >
        <TouchableOpacity
          onPress={onPrintPress}
          className="p-4 flex flex-row items-center justify-center gap-2"
        >
          <Ionicons name="print" size={16} color="white" />
          <Text className="text-sm text-white">Print</Text>
        </TouchableOpacity>
        {/* <TouchableOpacity className="p-4 flex flex-row items-center justify-center gap-2">
          <Ionicons name="call" size={16} color="white" />
          <Text className="text-sm text-white">Contact Customer</Text>
        </TouchableOpacity>
        <TouchableOpacity className="p-4 flex flex-row items-center justify-center gap-2">
          <Ionicons name="card-outline" size={16} color="white" />
          <Text className="text-sm text-white">Refund</Text>
        </TouchableOpacity> */}
      </View>

      {/* Order Completed Button (status_id === 1) */}
      {order.order_status_id === 1 && (
        <TouchableOpacity
          onPress={() =>
            dispatch(setOrderStatus({ status: 2, orderId: order.order_id }))
          }
          className="m-2 p-3 to-purple-600 text-center items-center flex flex-row rounded-lg gap-2 bg-purple-800"
        >
          <Ionicons name="checkmark" size={16} color="white" />
          <Text className="translate-y-[1px] text-white">Order Completed</Text>
        </TouchableOpacity>
      )}

      {/* Items */}
      <View className="p-4 space-y-2">
        {order.items.map((item: OrderedItem, idx: number) => (
          <View key={item.ordered_item_id ?? idx} className="py-1">
            <View className="flex-row items-center gap-2">
              <View className="bg-violet-100 px-2 py-0.5 rounded-full">
                <Text className="text-xs font-medium">{item.quantity}x</Text>
              </View>
              <Text className="font-medium flex-1">
                {capitalizeWords(item.name)}
              </Text>
              <Text className="text-sm text-gray-600">
                $
                {(
                  item.quantity *
                  (item.price +
                    item.modifications?.reduce(
                      (modSum, modification) =>
                        modSum + modification.price! / 100,
                      0
                    ))
                ).toFixed(2)}
              </Text>
            </View>

            {/* Comments */}
            {item.comments?.trim() && (
              <View className="ml-6 mt-1 pl-2 border-l border-gray-200">
                <Text className="text-sm text-gray-500 italic">
                  "{item.comments}"
                </Text>
              </View>
            )}

            {/* Modifications */}
            {item.modifications?.map((mod, mIdx) => (
              <View
                key={mIdx}
                className="ml-6 mt-1 pl-2 border-l border-gray-200"
              >
                <Text className="text-sm text-purple-700">
                  {capitalizeWords(mod.modification)}
                  {mod.price! > 0 && `  $${(mod.price! / 100).toFixed(2)}`}
                </Text>
              </View>
            ))}
          </View>
        ))}
      </View>

      {/* Summary */}
      <View className="mt-4 pt-2 px-4 pb-4 border-t border-gray-200">
        <View className="flex-row justify-between">
          <Text className="text-gray-600">Subtotal</Text>
          <Text className="text-gray-600">${subtotal.toFixed(2)}</Text>
        </View>
        <View className="flex-row justify-between mt-1">
          <Text className="text-gray-600">Tax (6%)</Text>
          <Text className="text-gray-600">${tax.toFixed(2)}</Text>
        </View>
        <View className="border-t border-gray-300 mt-2 pt-2 flex-row justify-between">
          <Text className="">Total</Text>
          <Text className="">${total.toFixed(2)}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}
