import { Link, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "@zorgo/shared/src/components/Image";
import {
  Text,
  View,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Pressable,
} from "react-native";
import React, { useMemo } from "react";
import { CartStore, OrderItem } from "@zorgo/shared";
import calculateItemPrice from "@zorgo/shared/utils/priceUtils";

export default function Cart() {
  const router = useRouter();

  const cartItems = CartStore((state) => state.workingOrder.items);
  const removeItem = CartStore((state) => state.removeItem);
  const updateItem = CartStore((state) => state.updateItem);

  const total = useMemo(() => {
    return cartItems.reduce((total, item) => total + calculateItemPrice(item), 0);
  }, [cartItems]);

  function adjustCount(index: number, adjust: number) {
    const item = cartItems[index];
    const newQuantity = item.quantity + adjust;

    if (newQuantity <= 0) {
      removeItem(index);
    } else {
      updateItem({ ...item, quantity: newQuantity }, index);
    }
  }

  function formatSelections(item: OrderItem): string {
    const originalComponents = item.components
      ?.filter((component) => component.quantity_servings > 0)
      .map((component) => component.name);

    const selectionComponents = item.selections
      ?.map((selection) => selection.selections.map((s) => s.name))
      .flat();

    const totalComponents =
      originalComponents?.concat(selectionComponents || []) || [];

    return totalComponents.sort((a, b) => a.localeCompare(b)).join(", ");
  }

  return (
    <SafeAreaView className="flex-1 bg-white">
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
            Cart
          </Text>
        </View>

        {/* the items in cart */}

        {cartItems.length === 0 && (
          <View className="flex flex-col bg-white pt-4">
            <Text className="text-fontColor text-4xl">No items in cart</Text>
          </View>
        )}

        <FlatList
          data={cartItems}
          className="mt-12"
          ItemSeparatorComponent={() => <View className="h-4" />}
          renderItem={({ item, index }) => {
            return (
              <View className={"flex-row items-center py-4 gap-12"}>
                <View className="flex-1">
                  <Text className=" text-fontColor text-4xl font-semibold">
                    {item.name}
                  </Text>
                  <Text className=" text-fontColor text-2xl">
                    {formatSelections(item)}
                  </Text>
                  <Text className=" text-fontColor text-2xl">
                    ${(calculateItemPrice(item) / 100).toFixed(2)}
                  </Text>
                </View>

                {/* right side */}
                <View className="flex flex-col justify-between items-center gap-4">
                  {/* edit item */}
                  <Pressable
                    onPress={() =>
                      router.push(
                        `/itemCustomization?item_id=${item.item_id}&edit=true&item_index=${index}`
                      )
                    }
                    className="self-end w-12 aspect-square rounded-xl justify-center items-center"
                  >
                    <Image
                      source={require("./assets/icons/pencil.png")}
                      className="w-8 h-8"
                    />
                  </Pressable>

                  {/* quantity selector */}
                  <View className="flex-row bg-gray-100 p-2 items-center rounded-xl">
                    <TouchableOpacity
                      onPress={() => {
                        adjustCount(index, -1);
                      }}
                    >
                      <Image
                        source={
                          item.quantity == 1
                            ? require("./assets/images/trash.png")
                            : require("./assets/images/minus.png")
                        }
                        className="w-[25px] h-[25px]"
                      />
                    </TouchableOpacity>

                    <Text className="text-[25px] ml-[20px] mr-[20px] font-semibold text-fontColor">
                      {item.quantity}
                    </Text>

                    <TouchableOpacity
                      onPress={() => {
                        adjustCount(index, 1);
                      }}
                    >
                      <Image
                        source={require("./assets/images/plus.png")}
                        className="w-[25px] h-[25px]"
                      />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            );
          }}
        />

        {/* pricing info */}
        <View className="flex flex-col bg-white pt-4">
          <Text className="text-fontColor text-xl">
            Subtotal: ${(total / 100).toFixed(2)}
          </Text>
          <Text className="text-fontColor text-xl">
            Tax: ${((total * 0.06) / 100).toFixed(2)}
          </Text>
          <Text className="text-fontColor text-3xl mt-4 font-bold">
            Total: ${((total * 1.06) / 100).toFixed(2)}
          </Text>
        </View>
      </View>

      {/* bottom view */}
      <View className="p-8 gap-4 w-full flex flex-row">
        <Pressable
          onPress={() => router.push("/orderType")}
          className="h-24 w-full bg-zorgoPurple p-6 px-12 rounded-xl flex justify-center items-center flex-row gap-6"
        >
          <Image
            source={require("./assets/images/dollar.png")}
            className="h-8 w-8"
          />
          <Text className="text-white text-2xl font-bold">
            Proceed to Payment
          </Text>
        </Pressable>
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
