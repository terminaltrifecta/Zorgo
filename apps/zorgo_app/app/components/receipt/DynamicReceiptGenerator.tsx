import React, { forwardRef, useEffect, useState } from "react";
import { View, Text } from "react-native";
import ViewShot, { CaptureOptions } from "react-native-view-shot";
import { twMerge } from "tailwind-merge";
import { useAppSelector } from "../../redux/hooks";
import { ReceiptComponent } from "./ReceiptComponents";
import { TemplateService } from "../../utils/TemplateService";
import type { Order } from "@zorgo/shared"; // Use new interfaces
import type {
  ReceiptTemplate,
  ReceiptLayout,
  ReceiptComponent as ReceiptComponentType,
  TemplateType,
} from "../../redux/slices/receiptSlice";

interface DynamicReceiptGeneratorProps {
  order: Order;
  templateType?: TemplateType;
  templateId?: string;
}

interface TemplateData {
  template: ReceiptTemplate | null;
  layouts: ReceiptLayout[];
  components: ReceiptComponentType[];
}

export const DynamicReceiptGenerator = forwardRef<
  ViewShot,
  DynamicReceiptGeneratorProps
>(({ order, templateType = "CUSTOMER_SALE", templateId }, ref) => {
  const [templateData, setTemplateData] = useState<TemplateData>({
    template: null,
    layouts: [],
    components: [],
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { pixelWidth, textSize, lineSpacing } = useAppSelector(
    (state) => state.print
  );

  // Load template data on mount or when parameters change
  useEffect(() => {
    const loadTemplateData = async () => {
      setIsLoading(true);
      setError(null);

      try {
        console.log("🎯 DynamicReceiptGenerator: Loading template data", {
          templateType,
          templateId,
        });
        const data = await TemplateService.getTemplateByTypeAndId(
          templateType,
          templateId
        );
        setTemplateData(data);

        if (!data.template) {
          console.warn(
            "⚠️ DynamicReceiptGenerator: No template found, will render fallback"
          );
        } else {
          console.log(
            "✅ DynamicReceiptGenerator: Template loaded successfully",
            data.template.template_name
          );
        }
      } catch (err) {
        console.error(
          "❌ DynamicReceiptGenerator: Error loading template:",
          err
        );
        setError(
          err instanceof Error ? err.message : "Failed to load template"
        );

        // Try to load fallback data
        try {
          const fallbackData =
            await TemplateService.getTemplateByTypeAndId("CUSTOMER_SALE");
          setTemplateData(fallbackData);
        } catch (fallbackErr) {
          console.error(
            "❌ DynamicReceiptGenerator: Fallback also failed:",
            fallbackErr
          );
        }
      } finally {
        setIsLoading(false);
      }
    };

    loadTemplateData();
  }, [templateType, templateId]);

  // Render loading state
  if (isLoading) {
    return (
      <ViewShot
        ref={ref}
        options={{ format: "jpg", quality: 0.9, width: pixelWidth }}
      >
        <View
          className={twMerge(
            "bg-white flex flex-col items-center px-4 py-8",
            textSize,
            `w-[${pixelWidth}px]`
          )}
        >
          <Text className="text-center text-gray-500">
            Loading receipt template...
          </Text>
        </View>
      </ViewShot>
    );
  }

  // Render error state with fallback
  if (error && (!templateData.template || templateData.layouts.length === 0)) {
    return (
      <ViewShot
        ref={ref}
        options={{ format: "jpg", quality: 0.9, width: pixelWidth }}
      >
        <View
          className={twMerge(
            "bg-white flex flex-col items-center px-4 py-8",
            textSize,
            `w-[${pixelWidth}px]`
          )}
        >
          <Text className="text-center text-red-500 mb-4">Template Error</Text>
          <Text className="text-center text-gray-600 text-sm mb-4">
            {error}
          </Text>
          <Text className="text-center text-gray-500 text-xs">
            Please check your network connection or contact support
          </Text>
        </View>
      </ViewShot>
    );
  }

  // Render template-driven receipt or fallback to hardcoded layout
  const shouldUseFallback =
    !templateData.template || templateData.layouts.length === 0;

  if (shouldUseFallback) {
    console.log("⚡ DynamicReceiptGenerator: Using hardcoded fallback layout");
    return <HardcodedFallbackReceipt ref={ref} order={order} />;
  }

  console.log(
    `🎨 DynamicReceiptGenerator: Rendering template "${templateData.template?.template_name || "Unknown"}" with ${templateData.layouts.length} components`
  );

  return (
    <ViewShot
      ref={ref}
      options={{ format: "jpg", quality: 0.9, width: pixelWidth }}
    >
      <View
        className={twMerge(
          "bg-white flex flex-col items-center px-4 py-3",
          textSize,
          lineSpacing,
          `w-[${pixelWidth}px]`
        )}
      >
        {templateData.layouts.map((layout, index) => {
          const component = templateData.components.find(
            (c) => c.component_id === layout.component_id
          );

          if (!component) {
            console.warn(
              `⚠️ DynamicReceiptGenerator: Component not found for layout ${layout.layout_id}`
            );
            return (
              <View key={layout.layout_id} className="py-1">
                <Text className="text-red-500 text-xs">
                  Missing component: {layout.component_id}
                </Text>
              </View>
            );
          }

          // Merge default properties with custom properties
          const mergedProps = {
            ...component.default_properties,
            ...layout.properties,
          };

          console.log(
            `🔧 DynamicReceiptGenerator: Rendering ${component.component_type} with props:`,
            mergedProps
          );

          return (
            <View
              key={layout.layout_id}
              className="w-full mb-2"
              style={{
                marginBottom: component.component_type === "DIVIDER" ? 0 : 8,
              }}
            >
              <ReceiptComponent
                type={component.component_type}
                props={mergedProps}
                order={order}
              />
            </View>
          );
        })}

        {/* Template attribution if in debug mode */}
        {__DEV__ && (
          <View className="mt-4 p-2 bg-gray-100 rounded">
            <Text className="text-xs text-gray-600 text-center">
              Template: {templateData.template?.template_name || "Unknown"}
            </Text>
            <Text className="text-xs text-gray-500 text-center">
              Components: {templateData.layouts.length}
            </Text>
          </View>
        )}
      </View>
    </ViewShot>
  );
});

// Hardcoded fallback component that mimics the original ReceiptGen behavior
const HardcodedFallbackReceipt = forwardRef<ViewShot, { order: Order }>(
  ({ order }, ref) => {
    const { pixelWidth, textSize, lineSpacing } = useAppSelector(
      (state) => state.print
    );

    // Calculate subtotal - summing item prices and modifications (original logic)
    const subtotal = order.items.reduce((sum, item) => {
      const basePrice = item.price * item.quantity;
      const componentTotal =
        (item.components || []).reduce(
          (compSum: number, comp: any) => compSum + comp.total_price / 100,
          0
        ) * item.quantity;
      return sum + basePrice + componentTotal;
    }, 0);

    const tax = subtotal * 0.06; // 6% tax
    const total = subtotal + tax;
    const formatCurrency = (amount: number) => amount.toFixed(2);
    const currentDate = new Date();

    return (
      <ViewShot
        ref={ref}
        options={{ format: "jpg", quality: 0.9, width: pixelWidth }}
      >
        <View
          className={twMerge(
            "bg-white flex flex-col items-center px-4 py-3 text-center",
            textSize,
            `w-[${pixelWidth}px]`
          )}
        >
          {/* Header Section */}
          <Text className={twMerge("text-center font-bold mb-1", textSize)}>
            Amigos Street Tacos
          </Text>
          <Text className={twMerge("text-center", textSize)}>
            Order #{order.order_id}
          </Text>
          <Text className={twMerge("text-center", textSize)}>
            Name: {order.customer.name}
          </Text>
          <Text className={twMerge("text-center", textSize)}>
            {currentDate.toLocaleDateString()}{" "}
            {currentDate.toLocaleTimeString()}
          </Text>

          {/* Divider */}
          <View className="border-b border-gray-300 w-full my-3" />

          {/* Items Section */}
          <View
            className={twMerge("w-full flex flex-col space-y-3", lineSpacing)}
          >
            {order.items.map((item) => (
              <View key={item.ordered_item_id} className="w-full">
                <View className="flex flex-row justify-between items-start w-full">
                  <Text className={twMerge("font-bold", textSize)}>
                    {item.quantity}x
                  </Text>
                  <Text className={twMerge("text-right", textSize)}>
                    ${formatCurrency(item.price * item.quantity)}
                  </Text>
                </View>
                <Text className={twMerge("break-words w-full", textSize)}>
                  {item.name}
                </Text>
                {item.comments && (
                  <Text
                    className={twMerge("self-start italic mt-1 ml-4", textSize)}
                  >
                    Comments: {item.comments}
                  </Text>
                )}
                {(item.components || []).map((comp, idx) => (
                  <Text key={idx} className="text-xs ml-6 text-gray-600">
                    • {comp.component_name}{" "}
                    {comp.total_price &&
                      `($${(comp.total_price / 100).toFixed(2)})`}
                  </Text>
                ))}
              </View>
            ))}
          </View>

          {/* Divider */}
          <View className="border-b border-gray-300 w-full my-3" />

          {/* Total Section */}
          <View className="w-full space-y-1">
            <View className="flex flex-row justify-between">
              <Text className={twMerge("", textSize)}>Subtotal:</Text>
              <Text className={twMerge("text-right", textSize)}>
                ${formatCurrency(subtotal)}
              </Text>
            </View>
            <View className="flex flex-row justify-between">
              <Text className={twMerge("", textSize)}>Tax (6%):</Text>
              <Text className={twMerge("text-right", textSize)}>
                ${formatCurrency(tax)}
              </Text>
            </View>
            <View className="flex flex-row justify-between">
              <Text className={twMerge("font-medium", textSize)}>Total:</Text>
              <Text className={twMerge("text-right font-bold", textSize)}>
                ${formatCurrency(total)}
              </Text>
            </View>
          </View>

          {/* Footer */}
          <View className="mt-4 space-y-1">
            <Text className={twMerge("text-center", textSize)}>
              Thank you for your order!
            </Text>
            <Text className={twMerge("text-center", textSize)}>
              Visit us again!
            </Text>
            <Text className={twMerge("text-center font-bold mt-2", textSize)}>
              Ordering Powered by Zorgo!
            </Text>
            <Text
              className={twMerge("text-center text-gray-600 text-xs", textSize)}
            >
              zorgotech.com
            </Text>
          </View>

          {/* Debug info for fallback */}
          {__DEV__ && (
            <View className="mt-4 p-2 bg-yellow-100 rounded">
              <Text className="text-xs text-yellow-800 text-center">
                FALLBACK MODE - Template unavailable
              </Text>
            </View>
          )}
        </View>
      </ViewShot>
    );
  }
);
