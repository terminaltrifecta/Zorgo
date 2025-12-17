import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "@zorgo/native/components/Image";
import {
  Text,
  View,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Pressable,
  ScrollView,
} from "react-native";
import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import type { ViewToken } from "react-native";
import React from "react";
import {
  MenuItem,
  Category,
  CartStore,
  MenuStore,
} from "@zorgo";
import Item from "../../../components/menu/item";
import CategorySection from "../../../components/menu/category";

export default function Name() {
  const router = useRouter();
  //pulls real menu data from zustand and combines it with the categories
  const menu: MenuItem[] = MenuStore((state) => state.items);
  const categories: Category[] = MenuStore((state) => state.categories);
  const customer = CartStore((state) => state.workingOrder.customer);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState(0);

  const flatListRef = useRef<FlatList<any>>(null);
  const categoryScrollRef = useRef<FlatList<any>>(null);
  const categoryPositions = useRef<{ [key: number]: number }>({});
  const cartItems = CartStore((state) => state.workingOrder.items);

  let items = useMemo(() => {
    if (search == null || search == "") {
      return menu;
    } else {
      return menu.filter((item: MenuItem) => {
        // shows if its in the base item name
        return item.name.toLowerCase().includes(search.toLowerCase());
      });
    }
  }, [search]);

  const getTotalItemCount = () => {
    return cartItems.reduce((total, item) => total + item.quantity, 0);
  };

  const handleSelectCategory = (index: number) => {
    setCategory(index);
    // Fallback to scrollToIndex if position not yet measured
    // flatListRef.current?.scrollToIndex({
    //   animated: true,
    //   index,
    //   viewPosition: 0,
    // });
  };

  // adjusted the types to the ones we used
  const onViewableItemsChanged = useCallback(
    (info: {
      viewableItems: ViewToken<Category>[];
      changed: ViewToken<Category>[];
    }) => {
      if (
        info.viewableItems.length > 0 &&
        typeof info.viewableItems[0].index === "number" &&
        info.viewableItems[0].index !== null
      ) {
        setCategory(info.viewableItems[0].index);
      }
    },
    []
  );

  // Auto-scroll category selector to show selected category at the left
  useEffect(() => {
    categoryScrollRef.current?.scrollToIndex({
      animated: true,
      index: category,
      viewPosition: 0, // Position at the left edge
    });
  }, [category]);

  return (
    <SafeAreaView className="flex-1 bg-white">
      {/* top navbar */}
      <View className="flex flex-col p-16 pb-0 gap-y-8">
        <View className="flex flex-row justify-between align-middle">
          <View className="flex-row items-center justify-between">
            <Text className="text-5xl text-slate-700 font-bold">
              Welcome back,
              <Text className="text-zorgoPurple">{" " + customer?.first_name}</Text>
            </Text>
          </View>

          {/* restart button */}
          <Pressable
            className="w-12 h-12 p-2 rounded-xl bg-white"
            onPress={() => {
              router.dismissTo("/");
              CartStore.getState().resetOrder();
            }}
          >
            <Image
              className="w-full h-full -rotate-90"
              source={require("../../../assets/icons/restart.png")}
            />
          </Pressable>
        </View>

        <View className="flex-row items-center justify-center">
          {/* search bar*/}
          <TextInput
            placeholder="Search items..."
            placeholderTextColor={"rgba(0,0,0,0.4)"}
            value={search}
            onChangeText={setSearch}
            className="flex-1 bg-white rounded-[20px] h-[60px] pl-[20px] text-[18px] text-fontColor"
            style={styles.shadow}
          />
        </View>

        {/* Category selector */}
        <FlatList
          ref={categoryScrollRef}
          horizontal={true}
          data={categories}
          contentContainerStyle={{ paddingBottom: 20 }}
          onScrollToIndexFailed={(info) => {
            // Handle scroll failure gracefully (e.g., when list hasn't fully rendered)
            const wait = new Promise((resolve) => setTimeout(resolve, 100));
            wait.then(() => {
              categoryScrollRef.current?.scrollToIndex({
                index: info.index,
                animated: true,
                viewPosition: 0,
              });
            });
          }}
          renderItem={({ item, index }) => {
            return (
              <Pressable
                key={index}
                className={
                  "rounded-[15px] p-[10px] pl-[20px] pr-[20px] mr-[20px] h-[60px] justify-center" +
                  (index == category
                    ? " bg-zorgoPurple"
                    : " bg-[rgb(255,255,255)]")
                }
                style={styles.shadow}
                onPress={() => {
                  console.log("category pressed", index);
                  handleSelectCategory(index);
                }}
              >
                <Text
                  className={
                    "font-semibold text-[20px]" +
                    (index == category ? " text-white" : " text-fontColor")
                  }
                >
                  {item.name}
                </Text>
              </Pressable>
            );
          }}
        />
      </View>

      {/* iterates through each category */}
      <FlatList
        ref={flatListRef}
        className="p-16 pt-8 flex flex-col"
        viewabilityConfig={{ itemVisiblePercentThreshold: 50 }}
        onViewableItemsChanged={onViewableItemsChanged}
        data={categories}
        renderItem={({ item: category, index }) => {
          const categoryItems = items.filter(
            (item) => item.category_id === category.category_id
          ) as MenuItem[];

          if (categoryItems.length <= 0) {
            return <View></View>;
          }

          return (
            <View
              className="mb-16"
              onLayout={(event) => {
                categoryPositions.current[index] = event.nativeEvent.layout.y;
              }}
            >
              <CategorySection
                key={index}
                category={category}
                items={categoryItems}
              />
            </View>
          );
        }}
      />

      {/* bottom view */}
      <View className="p-8 gap-4 w-full flex flex-row">
        <Pressable
          onPress={() => router.push("/cart")}
          className="w-full h-24 bg-zorgoPurple p-6 px-12 rounded-xl flex justify-between items-center flex-row gap-6"
        >
          <View className="flex-row items-center gap-4">
            <Image
              source={require("../../../assets/images/cart.png")}
              className="h-8 w-8"
            />
            <Text className="text-white text-2xl font-bold">View Cart</Text>
          </View>
          <Text className="text-white text-2xl font-bold">
            {getTotalItemCount()} items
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
    shadowOpacity: 0,
    shadowRadius: 10,
    elevation: 10,
  },
});
