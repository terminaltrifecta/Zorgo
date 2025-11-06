import {
  OrderItem,
  Rule,
  RuleComponent,
  RuleItem,
} from "@zorgo/shared/interfaces";
import useCartStore from "@zorgo/shared/store/CartStore";
import { TouchableOpacity, View, Text, Pressable, StyleSheet } from "react-native";
import { useMemo } from "react";

export default function selectedOption(
  workingItem: OrderItem,
  setWorkingItem: (item: OrderItem) => void,
  selection: RuleItem | RuleComponent,
  rule: Rule,
  type: "item" | "component"
) {
  if (!workingItem.selections) return null;

  const id =
    type === "item"
      ? (selection as RuleItem).item_id
      : (selection as RuleComponent).component_id;

  const quantity =
    workingItem.selections
      .find((s) => s.rule_id === rule.rule_id) // the rule
      ?.selections.find((s) => s.id === id)?.quantity || 0;

  function handleIncrement() {
    if (quantity + 1 > rule.max_selection) return;

    setWorkingItem({
      ...workingItem,
      selections: workingItem.selections?.map((s) =>
        s.rule_id === rule.rule_id
          ? {
              ...s,
              selections: s.selections.map((s) =>
                s.id === (selection as RuleItem).item_id ||
                s.id === (selection as RuleComponent).component_id
                  ? { ...s, quantity: s.quantity + 1 }
                  : s
              ),
            }
          : s
      ),
    });
  }

  function handleDecrement() {
    if (quantity - 1 <= 0) {
      handleRemove();
      return;
    }

    setWorkingItem({
      ...workingItem,
      selections: workingItem.selections?.map((s) =>
        s.rule_id === rule.rule_id
          ? {
              ...s,
              selections: s.selections.map((s) =>
                s.id === (selection as RuleItem).item_id ||
                s.id === (selection as RuleComponent).component_id
                  ? { ...s, quantity: s.quantity - 1 }
                  : s
              ),
            }
          : s
      ),
    });
  }

  function handleRemove() {
    setWorkingItem({
      ...workingItem,
      selections: workingItem.selections!.map((s) =>
        s.rule_id === rule.rule_id
          ? { ...s, selections: s.selections.filter((s) => s.id !== id) }
          : s
      ),
    });
  }

  return (
    <View key={id} className="h-[150px] w-[30%]">
      <Pressable
        onPress={handleRemove}
        className="px-4 rounded-3xl flex flex-row justify-center items-center h-full bg-purple-100 border-2 border-zorgoPurple"
      >
        <View className="flex-1 items-start justify-center">
          <Text className="text-[1.5rem] font-semibold text-start text-fontColor">
            {selection.name}
          </Text>
          {selection.upcharge_price > 0 && (
            <Text className="text-[1rem] text-fontColor">
              ${(selection.upcharge_price / 100).toFixed(2)}
            </Text>
          )}
        </View>
        <View className="flex items-center mt-4">
          <Pressable onPress={handleIncrement} className="w-8 h-8 items-center">
            <Text className="text-zorgoPurple text-xl font-bold">+</Text>
          </Pressable>
          <Text className="text-zorgoPurple text-xl font-bold min-w-[30px] text-center">
            {quantity}
          </Text>
          {<Pressable
            onPress={handleDecrement}
            className="w-8 h-8 items-center"
          >
            <Text className="text-zorgoPurple text-xl font-bold">−</Text>
          </Pressable>}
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