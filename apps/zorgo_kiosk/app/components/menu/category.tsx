import React from "react";
import { View, Text } from "react-native";
import { Category, MenuItem  } from "@zorgo/shared";
import Item from "./item";

export default function CategorySection({ category, items }: { category: Category, items: MenuItem[] }) {
    
  return (
    <View className="w-full">
      <Text className="mb-4 text-5xl font-bold text-fontColor">
        {category.name}
      </Text>
      {/* iterates through the items */}
      <View className="flex flex-row flex-wrap gap-4">
        {
        items.map((item) => (
          <Item key={item.item_id} item={item} />
        ))}
      </View>
    </View>
  );
}
