import React, { useState, useEffect } from "react";
import { View, TouchableOpacity } from "react-native";
import { capitalizeWords } from "@/app/utils/utils";
import { Text } from "react-native";

interface OrderPillProps {
  tabs: string[];
  activeTab: string;
  setActiveTab: React.Dispatch<React.SetStateAction<string>>;
}

export default function OrderPill({
  tabs,
  activeTab,
  setActiveTab,
}: OrderPillProps) {
  // Local state for immediate visual feedback
  const [visualActiveTab, setVisualActiveTab] = useState(activeTab);

  // Sync with parent when activeTab changes
  useEffect(() => {
    setVisualActiveTab(activeTab);
  }, [activeTab]);

  const handleTabPress = (tab: string) => {
    // Update visual state immediately
    setVisualActiveTab(tab);
    // Notify parent (content update can be async)
    setActiveTab(tab);
  };

  return (
    <View className=" bg-white absolute bottom-0 py-3 left-0 right-0 px-4">
      <View className="flex items-center justify-center w-full">
        <View className="w-2/3 flex-row bg-white rounded-full shadow-xl p-1">
          {tabs.map((tab) => (
            <TouchableOpacity
              key={tab}
              onPress={() => handleTabPress(tab)}
              activeOpacity={0.7}
              className={`flex-1 items-center justify-center p-3 rounded-full ${
                visualActiveTab === tab ? "bg-purple-600" : "bg-transparent"
              }`}
            >
              <Text
                className={`text-sm font-semibold ${
                  visualActiveTab === tab ? "text-white" : "text-gray-700"
                }`}
              >
                {capitalizeWords(tab)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );
}
