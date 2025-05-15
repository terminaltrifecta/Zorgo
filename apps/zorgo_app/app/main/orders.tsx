import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from "react";
import { View, ScrollView, Text } from "react-native";
import { StatusBar as ExpoStatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import { Audio } from "expo-av";
import { DateTime } from "luxon";
import MountThunks from "../components/MountThunks";

import { OrderCard } from "@/components/ui/OrderCard";
import { RootState } from "../redux/store";
import { useSelector } from "react-redux";
import OrderPill from "@/components/ui/thePill";

const quantityOrdersDisplayed = 15;

const OrdersScreen = () => {
  const [activeTab, setActiveTab] = useState<string>("current");
  const [displayedCount, setDisplayedCount] = useState<number>(
    quantityOrdersDisplayed,
  );

  const oldOrders = useSelector((state: RootState) => state.orders.oldOrders);
  const newOrders = useSelector((state: RootState) => state.orders.newOrders);

  const orders = useMemo(
    () => (activeTab === "current" ? newOrders : oldOrders),
    [activeTab, newOrders, oldOrders],
  );

  // Reset pagination when orders or tab change
  useEffect(() => {
    setDisplayedCount(quantityOrdersDisplayed);
  }, [orders, activeTab]);

  const displayedOrders = orders.slice(0, displayedCount);

  const loadMore = () => {
    if (displayedCount >= orders.length) return;
    setDisplayedCount((prev) =>
      Math.min(prev + quantityOrdersDisplayed, orders.length),
    );
  };

  const handleRefundOrder = useCallback((orderId: number) => {
    console.log("Refund order request from OrdersScreen:", orderId);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  }, []);

  const handleContactCustomer = useCallback((orderId: number) => {
    console.log("Contact customer request for order:", orderId);
  }, []);

  return (
    <SafeAreaView
      className="flex-1 bg-gray-100"
      edges={["bottom", "left", "right"]}
    >
      <Text className="bg-purple-600 text-white font-bold text-3xl text-center p-8">
        Orders
      </Text>
      <GestureHandlerRootView className="flex-1">
        <ScrollView
          contentContainerClassName="p-4"
          showsVerticalScrollIndicator={false}
          onScroll={({ nativeEvent }) => {
            const { layoutMeasurement, contentOffset, contentSize } =
              nativeEvent;
            const thresholdPx = (contentSize.height / displayedCount) * 10;
            if (
              layoutMeasurement.height + contentOffset.y >=
              contentSize.height - thresholdPx
            ) {
              loadMore();
            }
          }}
          scrollEventThrottle={16}
        >
          {orders.length > 0 ? (
            <View className="flex flex-row">
              {/* Left Column */}
              <View className="w-1/2 pr-2 space-y-4">
                {displayedOrders
                  .filter((_, index) => index % 2 === 0)
                  .map((order) => (
                    <OrderCard key={order.order_id} order={order} />
                  ))}
              </View>

              {/* Right Column */}
              <View className="w-1/2 pl-2 space-y-4">
                {displayedOrders
                  .filter((_, index) => index % 2 === 1)
                  .map((order) => (
                    <OrderCard key={order.order_id} order={order} />
                  ))}
              </View>
            </View>
          ) : (
            <View className="w-full items-center justify-center py-16">
              <Text className="text-gray-500 text-lg text-center">
                No {activeTab} orders found.
              </Text>
            </View>
          )}
        </ScrollView>

        {/* Filter Pill at the bottom */}
        <OrderPill
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          tabs={["current", "past"]}
        />
      </GestureHandlerRootView>
      <ExpoStatusBar style="auto" />
    </SafeAreaView>
  );
};

export default OrdersScreen;
