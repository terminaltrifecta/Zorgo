import React, { memo } from "react";
import { View, Text } from "react-native";
import { Category, MenuItem } from "@zorgo";
import Item from "./item";

function CategorySection({ category, items }: { category: Category, items: MenuItem[] }) {

  return (
    <View className="w-full">
      <Text className="my-4 text-4xl font-semibold text-fontColor">
        {category.name}
      </Text>
      {/* iterates through the items */}
      <View className="flex flex-row flex-wrap  gap-4">
        {
          items.map((item) => (
            <Item key={item.base_item_id} item={item} />
          ))}
      </View>
    </View>
  );
}

export default memo(CategorySection);
