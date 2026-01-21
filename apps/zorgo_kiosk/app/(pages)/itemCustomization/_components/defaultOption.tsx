import { OrderItem, Component } from "@zorgo/universal/interfaces";
import React from "react";
import {
  TouchableOpacity,
  View,
  Text,
  Pressable,
  StyleSheet,
} from "react-native";
import { twMerge } from "tailwind-merge";

export default function defaultOption(
  workingItem: OrderItem,
  setWorkingItem: (item: OrderItem) => void,
  component: Component,
  selected: boolean
) {
  function handleClick() {
    if (selected) {
      setWorkingItem({
        // set the quantity of the component to 0
        ...workingItem,
        components: workingItem.components?.map((c) =>
          c.id === component.id
            ? { ...c, quantity_servings: 0 }
            : c
        ),
      });
    } else {
      // set the quantity to the original quantity
      setWorkingItem({
        ...workingItem,
        components:
          workingItem.components?.map((c) =>
            c.id === component.id
              ? { ...c, quantity_servings: component.servings_per_item! }
              : c
          ) || [],
      });
    }
  }

  const mainClasses = selected
    ? "border-primary bg-primary"
    : "border-gray-100 bg-background";

    const textClass = selected ? "text-primaryText" : "text-backgroundText";
  return (
    <View key={component.id} className="h-[150px] w-[30%]">
      <Pressable
        onPress={handleClick}
        className={twMerge("px-2 rounded-3xl flex justify-center items-center h-full border-2", mainClasses)}
      >
        <View className="flex items-start justify-center">
          <Text className={twMerge("text-[1.5rem] font-semibold text-start", textClass)}>
            {component.name}
          </Text>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  shadow: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 5,
  },
});
