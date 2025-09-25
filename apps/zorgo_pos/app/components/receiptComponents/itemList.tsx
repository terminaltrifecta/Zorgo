import React from "react";
import { View, Text } from "react-native";
import { ReceiptComponentProps } from "../../config/props";
import "../../global.css";

export const ItemList: React.FC<ReceiptComponentProps> = ({
  order,
  layout,
}) => {
  // Extract properties - merge defaults with layout overrides
  const props = layout.properties;

  // Destructure what we need with defaults
  const {
    fontSize = "14px",
    alignment = "left",
    showPrices = true,
    showModifiers = true,
    showQuantities = true,
  } = props as any; // override since we know the type

  // Convert alignment to NativeWind classes
  const alignClass =
    alignment === "center"
      ? "items-center"
      : alignment === "right"
        ? "items-end"
        : "items-start";

  // Convert fontSize to NativeWind (assuming standard sizes)
  const textSize =
    fontSize === "12px"
      ? "text-xs"
      : fontSize === "14px"
        ? "text-sm"
        : fontSize === "16px"
          ? "text-base"
          : "text-sm";

  return (
    <View className="w-full px-4">
      {order.items.map((item, index) => (
        <View key={index} className="mb-3">
          {/* Main item row */}
          <View className="flex-row justify-between">
            <View className="flex-1">
              <Text className={`${textSize} text-black`}>
                {showQuantities && item.quantity > 1 && `${item.quantity}x `}
                {item.name}
              </Text>
            </View>
            {showPrices && (
              <Text className={`${textSize} text-black ml-4`}>
                ${((item.price || 0) * (item.quantity || 1)).toFixed(2)}
              </Text>
            )}
          </View>

          {/* Modifiers */}
          {showModifiers && item.components && item.components.length > 0 && (
            <View className="ml-4">
              {item.components.map(
                (comp, i) =>
                  !comp.is_base && (
                    <Text key={i} className={`${textSize} text-gray-600`}>
                      - {comp.name}
                      {comp.upcharge! > 0 &&
                        ` (+$${comp.upcharge!.toFixed(2)})`}
                    </Text>
                  )
              )}
            </View>
          )}
        </View>
      ))}
    </View>
  );
};
