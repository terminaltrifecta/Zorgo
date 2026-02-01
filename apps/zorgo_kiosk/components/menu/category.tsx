import React from "react";
import { View, Text } from "react-native";
import { Category, MenuItem } from "@zorgo";
import Item from "./item";

export default function CategorySection({ category, items }: { category: Category, items: MenuItem[] }) {

  return (
    <View className="w-full">
      <Text className="my-8 text-4xl font-semibold text-fontColor">
        {category.name}
      </Text>
      {/* iterates through the items */}
      <View className="flex flex-row flex-wrap  gap-4">
        {
          items.map((item, index) => (
            <Item key={index} item={item} />
          ))}
      </View>
    </View>
  );
}
