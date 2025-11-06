import { OrderItem, Component, OrderComponent } from "@zorgo/shared/interfaces";
import React from "react";
import {
  TouchableOpacity,
  View,
  Text,
  Pressable,
  StyleSheet,
} from "react-native";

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
          c.component_id === component.component_id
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
            c.component_id === component.component_id
              ? { ...c, quantity_servings: component.servings_per_item }
              : c
          ) || [],
      });
    }
  }

  const classes = selected
    ? "border-zorgoPurple bg-purple-100"
    : "border-gray-100 bg-white";
  return (
    <View key={component.component_id} className="h-[150px] w-[30%]">
      <Pressable
        onPress={handleClick}
        className={`px-2 rounded-3xl flex justify-center items-center h-full border-2 ${classes}`}
      >
        <View className="flex items-start justify-center">
          <Text className="text-[1.5rem] font-semibold text-start text-fontColor">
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
