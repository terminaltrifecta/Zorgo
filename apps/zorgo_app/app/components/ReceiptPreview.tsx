import React, { useState, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import ViewShot from "react-native-view-shot";
import { useAppSelector } from "../redux/store";
import { DynamicReceiptGenerator } from "./receipt/DynamicReceiptGenerator";
import { captureReceiptAsUri } from "../utils/ReceiptGen";
import type { Order } from "../interfaces";

interface ReceiptPreviewProps {
  disabled?: boolean;
}

// Sample order data for preview
const getSampleOrder = (): Order => ({
  order_id: 123,
  customer: {
    customer_id: 1,
    name: "John Doe",
    phone_number: 5551234567,
    email: "john@example.com",
  },
  items: [
    {
      ordered_item_id: 1,
      name: "Carne Asada Tacos",
      price: 12.99,
      quantity: 2,
      comments: "Extra spicy please",
      item_id: 101,
      category_id: 1,
      modifications: [
        { modification_id: 1, modification: "Extra Cheese", price: 150 }, // $1.50 in cents
        { modification_id: 2, modification: "No Onions", price: 0 },
      ],
    },
    {
      ordered_item_id: 2,
      name: "Guacamole & Chips",
      price: 8.99,
      quantity: 1,
      comments: "",
      item_id: 102,
      category_id: 2,
      modifications: [],
    },
    {
      ordered_item_id: 3,
      name: "Horchata",
      price: 3.5,
      quantity: 2,
      comments: "",
      item_id: 103,
      category_id: 3,
      modifications: [
        { modification_id: 3, modification: "Extra Cinnamon", price: 50 }, // $0.50 in cents
      ],
    },
  ],
  time_placed: new Date().toISOString(),
  time_requested: Date.now(),
  order_status_id: 1,
  location_id: 1,
});

export const ReceiptPreview: React.FC<ReceiptPreviewProps> = ({
  disabled = false,
}) => {
  const [showModal, setShowModal] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const receiptRef = useRef<ViewShot>(null);

  const { activeTemplateId, isLoadingTemplates } = useAppSelector(
    (state) => state.receipt
  );
  const sampleOrder = getSampleOrder();

  const handlePreview = () => {
    console.log("👁️ ReceiptPreview: Opening preview modal");
    setShowModal(true);
  };

  const handleCaptureReceipt = async () => {
    if (!receiptRef.current) return;

    setIsCapturing(true);
    try {
      console.log("📸 ReceiptPreview: Capturing receipt image...");
      const uri = await captureReceiptAsUri(receiptRef, {
        format: "png",
        quality: 0.9,
        result: "tmpfile",
      });
      console.log("✅ ReceiptPreview: Receipt captured:", uri);

      // Here you could implement sharing/saving functionality
      // For now, just show success
      alert("Receipt preview captured successfully!");
    } catch (error) {
      console.error("❌ ReceiptPreview: Failed to capture receipt:", error);
      alert("Failed to capture receipt preview");
    } finally {
      setIsCapturing(false);
    }
  };

  const isDisabled = disabled || isLoadingTemplates;

  return (
    <>
      <TouchableOpacity
        onPress={handlePreview}
        disabled={isDisabled}
        className={`flex-row items-center justify-center py-3 rounded-xl shadow-sm ${
          isDisabled
            ? "bg-gray-300 opacity-50"
            : "bg-green-600 hover:bg-green-700"
        }`}
        activeOpacity={0.8}
      >
        {isLoadingTemplates ? (
          <>
            <ActivityIndicator
              size="small"
              color="white"
              style={{ marginRight: 8 }}
            />
            <Text className="text-white font-semibold text-base">
              Loading...
            </Text>
          </>
        ) : (
          <>
            <Ionicons
              name="eye-outline"
              size={20}
              color="white"
              style={{ marginRight: 8 }}
            />
            <Text className="text-white font-semibold text-base">
              Preview Receipt
            </Text>
          </>
        )}
      </TouchableOpacity>

      {/* Preview Modal */}
      <Modal
        visible={showModal}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setShowModal(false)}
      >
        <View className="flex-1 bg-gray-100">
          {/* Header */}
          <View className="bg-[#7B3FF2] pt-12 pb-6 px-4">
            <View className="flex-row items-center justify-between">
              <TouchableOpacity
                onPress={() => setShowModal(false)}
                className="w-8 h-8 items-center justify-center rounded-full bg-white/20"
              >
                <Ionicons name="arrow-back" size={20} color="white" />
              </TouchableOpacity>

              <Text className="text-white font-bold text-xl">
                Receipt Preview
              </Text>

              <TouchableOpacity
                onPress={handleCaptureReceipt}
                disabled={isCapturing}
                className="w-8 h-8 items-center justify-center rounded-full bg-white/20"
              >
                {isCapturing ? (
                  <ActivityIndicator size="small" color="white" />
                ) : (
                  <Ionicons name="camera-outline" size={20} color="white" />
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* Template Info */}
          <View className="bg-white px-4 py-3 border-b border-gray-200">
            <Text className="text-sm text-gray-600">
              {activeTemplateId
                ? `Template ID: ${activeTemplateId}`
                : "Using fallback template"}
            </Text>
            <Text className="text-xs text-gray-500 mt-1">
              This is a preview with sample data
            </Text>
          </View>

          {/* Receipt Preview */}
          <ScrollView
            className="flex-1 bg-gray-100"
            contentContainerStyle={{
              paddingVertical: 20,
              alignItems: "center",
            }}
            showsVerticalScrollIndicator={false}
          >
            <View className="bg-white rounded-lg shadow-lg p-4 mx-4">
              <DynamicReceiptGenerator
                ref={receiptRef}
                order={sampleOrder}
                templateType="CUSTOMER_SALE"
                templateId={activeTemplateId || undefined}
              />
            </View>

            {/* Preview Notice */}
            <View className="mt-6 mx-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
              <View className="flex-row items-center mb-2">
                <Ionicons name="information-circle" size={20} color="#3B82F6" />
                <Text className="text-blue-700 font-medium ml-2">
                  Preview Note
                </Text>
              </View>
              <Text className="text-blue-600 text-sm">
                This preview uses sample order data. Actual receipts will use
                real order information from your POS system.
              </Text>
            </View>
          </ScrollView>

          {/* Action Buttons */}
          <View className="bg-white p-4 border-t border-gray-200">
            <View className="flex-row gap-3">
              <TouchableOpacity
                onPress={() => setShowModal(false)}
                className="flex-1 py-3 rounded-xl bg-gray-200"
                activeOpacity={0.7}
              >
                <Text className="text-center font-semibold text-gray-700">
                  Close
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleCaptureReceipt}
                disabled={isCapturing}
                className={`flex-1 py-3 rounded-xl ${
                  isCapturing ? "bg-gray-300" : "bg-[#7B3FF2]"
                }`}
                activeOpacity={0.7}
              >
                <Text className="text-center font-semibold text-white">
                  {isCapturing ? "Capturing..." : "Capture Image"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
};
