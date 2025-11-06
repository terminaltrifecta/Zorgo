import { useRouter, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "@zorgo/shared/src/components/Image";
import { Text, View, StyleSheet, ScrollView, Pressable } from "react-native";
import { useState, useEffect, useMemo } from "react";
import twMerge, { twJoin } from "tailwind-merge";
import React from "react";
import {
  OrderItem,
  useGetMenu,
  OrderComponent,
  CartStore,
  RuleSelection,
} from "@zorgo/shared";
import option from "./components/itemCustomization/option";
import useCartStore from "@zorgo/shared/store/CartStore";
import selectedOption from "./components/itemCustomization/selectedOption";
import defaultOption from "./components/itemCustomization/defaultOption";
import calculateItemPrice from "@zorgo/shared/utils/priceUtils";

export default function ItemCustomization() {
  const router = useRouter();
  const { item_id, edit, item_index } = useLocalSearchParams<{
    item_id: string;
    edit: string;
    item_index: string;
  }>();
  const menu = useGetMenu();

  const isEditing = edit === "true";

  let editingItem: OrderItem | null = null; // it is only set if we are editing an item

  if (isEditing && item_index) {
    // the original item to compare it to
    editingItem = CartStore(
      (state) => state.workingOrder.items[parseInt(item_index)]
    );

    if (!editingItem) {
      router.back();
      return null;
    }
  }

  // Find the menu item from the store. this is going to be our working copy of the item
  const menuItem = menu.find(
    (item) => item.item_id === parseInt(item_id || "0")
  );

  // Don't render if no item found
  if (!menuItem) {
    router.back();
    return null;
  }

  // when adding a selection, we're gonna add that selection the selections array of the item
  // when changing the quantity, we're just gonna update that.

  const [workingItem, setWorkingItem] = useState<OrderItem>(
    editingItem || {
      // initialize to this item if they are editing
      item_id: menuItem.item_id,
      name: menuItem.name,
      quantity: 1,
      price: menuItem.price, // must change whenever selections are made
      components: menuItem.components.map((component) => ({
        ...component,
        quantity_servings: component.servings_per_item, // default value
      })) as OrderComponent[],
      selections: [],
      // notes: undefined
    }
  );

  const price = useMemo(() => {
    return calculateItemPrice(workingItem);
  }, [workingItem]);

  // list of components solely for display where the boolean is true if the component is not an original component
  const workingComponents = useMemo(
    () =>
      workingItem.components
        ?.filter((component) => component.quantity_servings > 0)
        .map((component) => ({
          id: component.component_id,
          name: component.name,
          isOriginal: true,
        }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [workingItem.components]
  );

  const [components, setComponents] = useState<
    { id: number; name: string; isOriginal: boolean }[]
  >(workingComponents || []);

  const buttonClasses = useMemo(() => {
    // true when all rules with required selections have at least the minimum number of selections
    const isValid = menuItem.rules.every((rule) => {
      return (
        // either there are no required selection or the sum of all selections is greater than or equal to the minimum selection
        rule.min_selection === 0 ||
        rule.min_selection <=
          (workingItem.selections
            ?.find((s) => s.rule_id === rule.rule_id)
            ?.selections.reduce(
              (acc, selection) => acc + selection.quantity,
              0
            ) || 0)
      );
    });

    console.log("isValid", isValid);
    return isValid ? "bg-zorgoPurple text-white" : "bg-gray-300";
  }, [workingItem.selections, menuItem.rules]);

  useEffect(() => {
    // instead of original components
    const newComponents = workingItem.selections
      ?.map((rule) => {
        return rule.selections.map((selection) => {
          return {
            id: selection.id,
            name: selection.name,
            isOriginal: false,
          };
        });
      })
      .flat();

    setComponents(
      [...(workingComponents || []), ...(newComponents || [])].sort((a, b) =>
        a.name.localeCompare(b.name)
      )
    );
  }, [workingItem.selections, workingItem.components]);

  const addItem = useCartStore((state) => state.addItem);
  const updateItem = useCartStore((state) => state.updateItem);

  function handleUpdateItem() {
    updateItem(workingItem, parseInt(item_index));
    router.dismissTo("/cart");
  }

  function handleAddToCart() {
    addItem(workingItem);
    router.dismissTo("/menu");
  }

  return (
    <SafeAreaView className="h-full bg-white">
      {/* back button in the corner */}
      <Pressable
        className="relative left-12 top-12 w-[60px] h-[60px] bg-fontColor rounded-[20px] justify-center items-center"
        style={styles.shadow}
        onPress={() => router.back()}
      >
        <Image
          className="w-[30px] h-[30px]"
          source={require("./assets/images/back.png")}
        />
      </Pressable>

      <View className="mt-24 flex-1 overflow-auto px-24 h-full">
        {/* item information */}
        <View className="flex-row items-center justify-between">
          <Text className="w-3/4 text-[5rem] font-bold text-fontColor">
            {menuItem.name}
          </Text>
          {workingItem.price && (
            <Text className="w-1/4 text-[2.5rem] text-fontColor">
              ${(price / 100).toFixed(2)}
            </Text>
          )}
        </View>
        <Text className="text-[2rem] text-fontColor">
          {components.map((component, index) => {
            let ending;

            if (index === components.length - 1) {
              ending = ".";
            } else if (index === components.length - 2) {
              ending = ", and ";
            } else {
              ending = ", ";
            }

            if (component.isOriginal) {
              return (
                <Text key={index} className="text-fontColor">
                  {component.name + ending}
                </Text>
              );
            } else {
              return (
                <Text key={index} className="text-zorgoPurple">
                  {component.name}
                  <Text className="text-fontColor">{ending}</Text>
                </Text>
              );
            }
          })}
        </Text>

        {/* customization options */}
        <ScrollView className="h-full mt-16">
          {menuItem.rules?.map((rule) => {
            const required = rule.min_selection > 0;

            const numSelected =
              workingItem.selections &&
              workingItem.selections.reduce(
                (acc, selection) =>
                  acc +
                  selection.selections.reduce(
                    (acc, selection) => acc + selection.quantity,
                    0
                  ),
                0
              );

            const maxSelected =
              numSelected && numSelected >= rule.max_selection;

            return (
              <View key={rule.rule_id} className="mb-12">
                <View className="flex-row items-center gap-3 mb-2">
                  <Text className="text-[2.5rem] font-bold text-fontColor">
                    {rule.group_name}
                  </Text>
                  {required && (
                    <View className="bg-green-400 rounded-full px-4 py-1">
                      <Text className="text-white text-[1rem] font-medium">
                        {rule.min_selection} Required
                      </Text>
                    </View>
                  )}
                </View>
                {rule.max_selection > 1 &&
                  rule.min_selection !== rule.max_selection && (
                    <Text className="text-[1.2rem] text-gray-500 mb-4">
                      {maxSelected
                        ? `Max Selected`
                        : `Up to ${rule.max_selection}`}
                    </Text>
                  )}

                <View className="gap-4 flex-row flex-wrap">
                  {rule.components?.map((component) => {
                    // if the component is present in your selections
                    const selection = workingItem.selections?.find(
                      (s) =>
                        s.rule_id === rule.rule_id &&
                        s.selections.some(
                          (s) => s.id === component.component_id
                        )
                    );

                    if (selection) {
                      // render the selected option
                      return selectedOption(
                        workingItem,
                        setWorkingItem,
                        component,
                        rule,
                        "component"
                      );
                    }
                    // render the option
                    return option(
                      workingItem,
                      setWorkingItem,
                      component,
                      rule,
                      "component"
                    );
                  })}
                  {rule.items?.map((item) => {
                    // render the selection option
                    const selection = workingItem.selections?.find(
                      (s) =>
                        s.rule_id === rule.rule_id &&
                        s.selections.some((s) => s.id === item.item_id)
                    );
                    if (selection) {
                      // render the selected option
                      return selectedOption(
                        workingItem,
                        setWorkingItem,
                        item,
                        rule,
                        "item"
                      );
                    }
                    // render the option
                    return option(
                      workingItem,
                      setWorkingItem,
                      item,
                      rule,
                      "item"
                    );
                  })}
                </View>
              </View>
            );
          })}

          {/* remove components */}
          <View className="w-full">
            <Text className="text-[2.5rem] font-bold text-fontColor mb-3">
              Default Ingredients
            </Text>
            <View className="gap-4 flex flex-row flex-wrap">
              {menuItem.components.map((component) => {
                const selected =
                  workingComponents?.some(
                    (c) => c.id === component.component_id
                  ) || false;

                return defaultOption(
                  workingItem,
                  setWorkingItem,
                  component,
                  selected
                );
              })}
            </View>
          </View>
        </ScrollView>
      </View>

      {/* bottom view */}
      <View className="p-8 gap-4 w-full flex flex-row">
        <Pressable
          onPress={isEditing ? handleUpdateItem : handleAddToCart}
          className={twJoin(
            "w-3/4 h-24 p-6 px-12 rounded-xl flex justify-center items-center flex-row gap-6",
            buttonClasses
          )}
        >
          <Image
            source={require("./assets/images/cart.png")}
            className="h-8 w-8"
          />
          <Text className="text-white text-2xl font-bold">
            {isEditing ? "Update Item" : "Add to cart"}
          </Text>
        </Pressable>

        <View className="w-1/4 rounded-xl border border-gray-300 p-2 flex flex-row justify-between items-center">
          <Pressable
            onPress={() => {
              if (workingItem.quantity <= 1) {
                return;
              }
              setWorkingItem({
                ...workingItem,
                quantity: workingItem.quantity - 1,
              });
            }}
            className="aspect-square w-1/3 bg-gray-300 rounded-xl flex items-center justify-center"
          >
            <Image
              source={require("./assets/images/minus.png")}
              className="w-6 h-6"
            />
          </Pressable>
          <Text className="text-fontColor text-2xl font-bold w-1/3 text-center">
            {workingItem.quantity}
          </Text>
          <Pressable
            onPress={() => {
              console.log("adding quantity", workingItem.quantity);
              setWorkingItem({
                ...workingItem,
                quantity: workingItem.quantity + 1,
              });
            }}
            className="aspect-square w-1/3 bg-gray-300 rounded-xl flex items-center justify-center"
          >
            <Image
              source={require("./assets/images/plus.png")}
              className="w-6 h-6"
            />
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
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
