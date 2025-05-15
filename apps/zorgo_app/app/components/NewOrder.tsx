"use client";
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Bell, X, ArrowRight } from "lucide-react-native";

interface NewOrdersNotificationModalProps {
  isVisible: boolean;
  onClose: () => void;
  onViewOrders: () => void;
  orderCount: number;
}

export function NewOrdersNotificationModal({
  isVisible,
  onClose,
  onViewOrders,
  orderCount,
}: NewOrdersNotificationModalProps) {
  // Don't render the modal at all if orderCount is 0 or less
  if (orderCount <= 0) {
    return null;
  }

  return (
    <Modal visible={isVisible} transparent animationType="fade">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1 justify-end"
      >
        <View className="flex-1 bg-black/50 justify-center items-center">
          <View className="bg-white rounded-3xl w-[80%] max-w-md">
            {/* Header */}
            <View className="flex-row justify-between items-center p-4 border-b border-gray-200">
              <Text className="text-xl font-bold text-purple-800">
                New Orders
              </Text>
              <TouchableOpacity
                onPress={onClose}
                className="w-8 h-8 rounded-full bg-gray-100 items-center justify-center"
              >
                <X size={18} color="#6b21a8" />
              </TouchableOpacity>
            </View>

            <View className="p-6">
              <View className="flex-row items-center mb-4">
                <View className="w-10 h-10 rounded-full bg-purple-100 items-center justify-center mr-3">
                  <Bell size={20} color="#6b21a8" />
                </View>
                <View className="flex-1">
                  <Text className="text-gray-800 font-medium text-base">
                    You have {orderCount} new{" "}
                    {orderCount === 1 ? "order" : "orders"}!
                  </Text>
                  <Text className="text-gray-600 mt-1">
                    {orderCount === 1
                      ? "A new order has been placed and is waiting for your attention."
                      : `${orderCount} new orders have been placed and are waiting for your attention.`}
                  </Text>
                </View>
              </View>

              <View className="flex-row justify-end mt-4">
                <TouchableOpacity
                  onPress={onClose}
                  className="px-4 py-2 rounded-lg bg-gray-100 mr-3"
                >
                  <Text className="text-gray-700 font-medium">Later</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => {
                    onViewOrders();
                    onClose();
                  }}
                  className="px-4 py-2 rounded-lg bg-purple-700 flex-row items-center"
                  style={{
                    shadowColor: "#6b21a8",
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.2,
                    shadowRadius: 3,
                    elevation: 3,
                  }}
                >
                  <Text className="text-white font-medium">View Orders</Text>
                  <ArrowRight size={16} color="white" className="ml-1" />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
