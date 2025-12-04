import { router } from "expo-router";
import React from "react";
import { Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "@zorgo/native/components/Image";
import CartStore from "@zorgo/universal/store/CartStore";

export default function OrderType() {
  return (
    <SafeAreaView className="flex-1 bg-white">
      {/* back button in the corner */}
      <Pressable
        className="relative left-12 top-12 w-[60px] h-[60px] bg-fontColor rounded-[20px] justify-center items-center"
        onPress={() => router.back()}
      >
        <Image
          source={require("./assets/images/back.png")}
          className="w-[30px] h-[30px]"
        />
      </Pressable>

      <View className="mt-24 overflow-auto px-24">
        <Text className="text-[5rem] font-bold text-fontColor">Where are you eating?</Text>
        <View className=" w-full mt-12 flex flex-row items-center justify-center gap-4">
          {/* to go */}
          <View className="flex flex-col w-1/2">
            <Text className="text-fontColor text-3xl">To Go</Text>
            <Pressable
              onPress={() => {
                CartStore.getState().setOrderType(1);
                router.push("/payment");
              }}
              className="p-12 aspect-square bg-gray-100 rounded-3xl justify-center items-center"
            >
              <Image
                source={require("./assets/icons/togo.png")}
                className="filter invert w-full h-full"
              />
            </Pressable>
          </View>

          {/* to go */}
          <View className="flex flex-col w-1/2">
            <Text className="text-fontColor text-3xl">Dine In</Text>
            <Pressable
              onPress={() => {
                CartStore.getState().setOrderType(2);
                router.push("/payment");
              }}
              className="p-12 aspect-square bg-gray-100 rounded-3xl justify-center items-center"
            >
              <Image
                source={require("./assets/icons/dinein.png")}
                className="w-full h-full"
              />
            </Pressable>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}
