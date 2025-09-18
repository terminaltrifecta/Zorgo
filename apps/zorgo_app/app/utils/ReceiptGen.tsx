// OrderReceipt.tsx - Now with Dynamic Template Support
import React, { forwardRef, RefObject } from "react";
import { View, Text } from "react-native";
import ViewShot, { CaptureOptions } from "react-native-view-shot";
import { Order } from "../interfaces"; // Use local interfaces
import { captureRef } from "react-native-view-shot";
import { useAppSelector } from "../redux/hooks";
import { DynamicReceiptGenerator } from "../components/receipt/DynamicReceiptGenerator";
import type { TemplateType } from "../redux/slices/receiptSlice";

interface OrderReceiptProps {
  order: Order;
  templateType?: TemplateType;
  templateId?: string;
}

export const OrderReceipt = forwardRef<ViewShot, OrderReceiptProps>(
  ({ order, templateType, templateId }, ref) => {
    const { activeTemplateId } = useAppSelector((state) => state.receipt);

    // Determine which template to use
    const finalTemplateId = templateId || activeTemplateId || undefined;
    const finalTemplateType = templateType || "CUSTOMER_SALE";

    console.log("🧾 OrderReceipt: Rendering with template", {
      finalTemplateType,
      finalTemplateId,
      orderItems: order.items.length,
    });

    return (
      <DynamicReceiptGenerator
        ref={ref}
        order={order}
        templateType={finalTemplateType}
        templateId={finalTemplateId}
      />
    );
  }
);

export const captureReceiptAsUri = async (
  receiptRef: RefObject<ViewShot>,
  options: {
    format?: "png" | "jpg" | "webm" | "raw";
    quality?: number;
    result?: "tmpfile" | "base64" | "data-uri" | "zip-base64";
    width?: number;
    height?: number;
  } = {}
): Promise<string> => {
  if (!receiptRef.current) {
    throw new Error("Receipt reference is not available");
  }

  const captureOptions: CaptureOptions = {
    format: "jpg",
    quality: 0.9,
    result: "tmpfile",
    ...options,
  };

  try {
    console.log(
      "📸 captureReceiptAsUri: Starting capture with options:",
      captureOptions
    );
    // Capture the receipt view and return the URI
    const uri = await captureRef(receiptRef.current, captureOptions);
    console.log("✅ captureReceiptAsUri: Capture successful:", uri);
    return uri;
  } catch (error) {
    console.error("❌ captureReceiptAsUri: Failed to capture receipt", error);
    throw error;
  }
};
