"use client";

import { useState } from "react";
import { View, TouchableOpacity, SafeAreaView, StatusBar } from "react-native";
import { Plus } from "lucide-react-native";
import { DebugInfoGrid } from "../components/DebugInfoGrid";

// Define the type for debug items to match the component props
type DebugItemColor = "purple" | "blue" | "green" | "red" | "orange" | "gray";

interface DebugItem {
  id: string;
  title: string;
  content?: string;
  isActive?: boolean;
  isToggleable?: boolean;
  isRefreshable?: boolean;
  color?: DebugItemColor;
}

export default function MenuScreen() {
  // Sample debug information items with properly typed colors
  const [debugItems, setDebugItems] = useState<DebugItem[]>([
    {
      id: "network",
      title: "Local?",
      content: "Connected",
      isActive: false,
      isToggleable: true,
      color: "green",
    },
  ]);

  const handleToggle = (id: string) => {
    setDebugItems(
      debugItems.map((item) =>
        item.id === id ? { ...item, isActive: !item.isActive } : item,
      ),
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-200">
      <StatusBar barStyle="light-content" />
      <View className="flex-1">
        <View className="flex-1">
          <DebugInfoGrid
            debugItems={debugItems}
            columns={4}
            onToggle={handleToggle}
          />
          <View className="absolute bottom-10 right-10">
            <TouchableOpacity
              className="w-14 h-14 rounded-full bg-purple-700 items-center justify-center shadow-lg"
              style={{
                shadowColor: "#6b21a8",
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.3,
                shadowRadius: 4,
                elevation: 5,
              }}
            >
              <Plus size={24} color="white" />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}
