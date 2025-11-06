import { MenuItem } from "@zorgo/shared";
import { router } from "expo-router";
import React from "react";
import { Pressable, View, Text } from "react-native";
import { StyleSheet } from "react-native";

export default function Item({ item }: { item: MenuItem }) {
  return (
    <Pressable
      onPress={() => router.push(`/itemCustomization?item_id=${item.item_id}`)}
      className="flex h-[225px] w-[30%] flex-col justify-between rounded-3xl bg-white p-8"
      style={styles.shadow}
    >
      {/* top part of the card */}
      <View className="flex gap-y-2">
        <Text
          className="text-3xl font-bold text-fontColor"
        >
          {item?.name}
        </Text>
        <Text
          className="text-md text-fontColor"
          numberOfLines={3}
          ellipsizeMode="tail"
        >
          {item.components.map((component) => component.name).join(", ")}
        </Text>
      </View>

      <Text className="w-full text-right font-bold text-2xl text-fontColor">
        ${(item?.price / 100).toFixed(2)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shadow: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 10,
  },
});
