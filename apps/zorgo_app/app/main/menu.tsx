"use client";

import { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
} from "react-native";
import { MenuList } from "../components/MenuList";
import OrderPill from "@/components/ui/thePill";
import React from "react";

export default function MenuScreen() {
  // Track which tab is active wid da the pill
  const [activeTab, setActiveTab] = useState<string>("items");

  return (
    <SafeAreaView className="flex-1 bg-white">
      <View className="bg-purple-600 p-8">
        <Text className="text-white font-bold text-3xl text-center">Menu</Text>
      </View>

      <View className="flex-1">
        {/* Content */}
        <View className="flex-1">
          <ScrollView
            className="flex-1"
            contentContainerStyle={{ paddingBottom: 120 }}
            showsVerticalScrollIndicator={false}
          >
            {/* Menu list content */}
            <MenuList isModifications={activeTab === "modifications"} />
          </ScrollView>

          {/* Pill Navigation pinned at bottom */}
          <OrderPill
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            tabs={["items", "modifications"]}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}
