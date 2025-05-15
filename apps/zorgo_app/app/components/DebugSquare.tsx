"use client";

import { View, Text, TouchableOpacity } from "react-native";
import { Info, ToggleLeft, ToggleRight, RefreshCw } from "lucide-react-native";

interface DebugInfoSquareProps {
  title: string;
  content?: string;
  isActive?: boolean;
  isToggleable?: boolean;
  isRefreshable?: boolean;
  onToggle?: () => void;
  onRefresh?: () => void;
  color?: "purple" | "blue" | "green" | "red" | "orange" | "gray";
}

export function DebugInfoSquare({
  title,
  content,
  isActive = false,
  isToggleable = false,
  isRefreshable = false,
  onToggle,
  onRefresh,
  color = "purple",
}: DebugInfoSquareProps) {
  // Color mapping for different states and colors
  const colorMap = {
    purple: {
      bg: isActive ? "bg-purple-100" : "bg-purple-50",
      border: isActive ? "border-purple-300" : "border-purple-200",
      title: "text-purple-800",
      content: "text-purple-600",
      icon: "#6b21a8",
    },
    blue: {
      bg: isActive ? "bg-blue-100" : "bg-blue-50",
      border: isActive ? "border-blue-300" : "border-blue-200",
      title: "text-blue-800",
      content: "text-blue-600",
      icon: "#1e40af",
    },
    green: {
      bg: isActive ? "bg-green-100" : "bg-green-50",
      border: isActive ? "border-green-300" : "border-green-200",
      title: "text-green-800",
      content: "text-green-600",
      icon: "#166534",
    },
    red: {
      bg: isActive ? "bg-red-100" : "bg-red-50",
      border: isActive ? "border-red-300" : "border-red-200",
      title: "text-red-800",
      content: "text-red-600",
      icon: "#b91c1c",
    },
    orange: {
      bg: isActive ? "bg-orange-100" : "bg-orange-50",
      border: isActive ? "border-orange-300" : "border-orange-200",
      title: "text-orange-800",
      content: "text-orange-600",
      icon: "#c2410c",
    },
    gray: {
      bg: isActive ? "bg-gray-100" : "bg-gray-50",
      border: isActive ? "border-gray-300" : "border-gray-200",
      title: "text-gray-800",
      content: "text-gray-600",
      icon: "#374151",
    },
  };

  const colors = colorMap[color];

  return (
    <View
      className={`aspect-square border rounded-xl ${colors.bg} ${colors.border} p-3 shadow-sm`}
      style={{
        shadowColor: colors.icon,
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
        elevation: 2,
      }}
    >
      <View className="flex-1">
        {/* Header */}
        <View className="flex-row justify-between items-start mb-1">
          <Text
            className={`font-medium text-sm ${colors.title}`}
            numberOfLines={1}
          >
            {title}
          </Text>
          <View className="flex-row">
            {isRefreshable && (
              <TouchableOpacity
                onPress={onRefresh}
                className="w-6 h-6 items-center justify-center"
                hitSlop={{ top: 10, right: 10, bottom: 10, left: 10 }}
              ></TouchableOpacity>
            )}
            {isToggleable && (
              <TouchableOpacity
                onPress={onToggle}
                className="w-6 h-6 items-center justify-center"
                hitSlop={{ top: 10, right: 10, bottom: 10, left: 10 }}
              >
                {isActive ? (
                  <ToggleRight size={16} color={colors.icon} />
                ) : (
                  <ToggleLeft size={16} color={colors.icon} />
                )}
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Content */}
        <View className="flex-1 justify-center">
          {content ? (
            <Text className={`text-xs ${colors.content}`}>{content}</Text>
          ) : (
            <View className="flex-1 items-center justify-center">
              <Info size={20} color={colors.icon} opacity={0.5} />
            </View>
          )}
        </View>

        {/* Status Indicator */}
        {isToggleable && (
          <View className="items-center mt-1">
            <View
              className={`w-2 h-2 rounded-full ${isActive ? `bg-${color}-500` : "bg-gray-300"}`}
            />
          </View>
        )}
      </View>
    </View>
  );
}
