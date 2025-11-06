import {
  OrderItem,
  Rule,
  RuleComponent,
  RuleItem,
} from "@zorgo/shared/interfaces";
import React from "react";
import { TouchableOpacity, View, Text, Pressable, StyleSheet } from "react-native";

export default function option(
  workingItem: OrderItem,
  setWorkingItem: (item: OrderItem) => void,
  option: RuleItem | RuleComponent,
  rule: Rule,
  type: "item" | "component"
) {
  const id =
    type === "item"
      ? (option as RuleItem).item_id
      : (option as RuleComponent).component_id;

  function handleAdd() {
    console.log(
      "adding option",
      JSON.stringify(workingItem.selections, null, 2)
    );

    // Check if a RuleSelection already exists for this rule_id
    const existingRuleSelection = workingItem.selections?.find(
      (s) => s.rule_id === rule.rule_id
    );

    // add the option to the working item
    setWorkingItem({
      ...workingItem,
      selections: existingRuleSelection
        ? // Add to existing RuleSelection's selections array
          workingItem.selections?.map((s) =>
            s.rule_id === rule.rule_id
              ? {
                  ...s,
                  selections: [
                    ...s.selections,
                    {
                      id: id,
                      quantity: 1,
                      type: type,
                      upcharge: option.upcharge_price,
                      name: option.name,
                    },
                  ],
                }
              : s
          )
        : // Create new RuleSelection
          [
            ...(workingItem.selections || []),
            {
              rule_id: rule.rule_id,
              selections: [
                {
                  id: id,
                  quantity: 1,
                  type: type,
                  upcharge: option.upcharge_price,
                  name: option.name,
                },
              ],
            },
          ],
    });
  }

  return (
    <View className="h-[150px] w-[30%]" key={id}>
      <Pressable
        onPress={handleAdd}
        className="px-2 rounded-3xl flex justify-center items-center h-full bg-white border-gray-200 border"
      >
        <View className="flex items-start justify-center">
          <Text className="text-[1.5rem] font-semibold text-start text-fontColor">
            {option.name}
          </Text>
          {option.upcharge_price > 0 && (
            <Text className="text-[1rem] text-fontColor mt-1">
              ${(option.upcharge_price / 100).toFixed(2)}
            </Text>
          )}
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