import { Link, useRouter } from "expo-router";
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from "./components/Image";
import { Text, View, TextInput, Pressable, TouchableOpacity, TouchableHighlight, StyleSheet, ScrollView, FlatList } from "react-native";
import { useState, useCallback, useRef } from "react";
import type { ViewToken } from "react-native";
import React from "react";
import { useGetMenu, useGetCategoryData } from "./store/menu"
import { MenuItem, Category as MenuCategory } from "./config/interfaces"
import useCart from "./store/cart";


const cartExample = [
    { name: "Burger", rules: "This is a summary of the rules selected or wtv", price: 5.00, count: 1 },
    { name: "Burger", rules: "Same name, different rules.", price: 15.3, count: 2 },
]



export default function Cart() {
    const router = useRouter();
    const [currentCart, setCurrentCart] = useState(cartExample);

    const adjustCount = (ind: number, adjust: number) => {
        const temp = [...currentCart];
        temp[ind].count += adjust;

        if (temp[ind].count == 0) temp.splice(ind, 1);

        setCurrentCart(temp);
    }



    return (
        <SafeAreaView className="flex-1 bg-white">

            {/* top navbar */}
            <View className="p-[20px] bg-zorgoPurple  border-b-[1px] border-b-white flex-row">

                <TouchableOpacity onPress={() => { router.dismissTo("/menu") }}>
                    <View className="w-[60px] h-[60px] bg-fontColor rounded-[20px] justify-center items-center" style={styles.shadow}>
                        <Image className="w-[30px] h-[30px]" source={require("./assets/images/back.png")} />
                    </View>
                </TouchableOpacity>

                <Text className="ml-[5px] text-[35px] text-white font-bold text-center flex-1">Shopping Cart</Text>

                <View className="w-[60px]"></View>
            </View>

            {/* the items in cart */}

            <FlatList
                className="flex-1 m-auto w-[100%] p-[50px]"
                data={currentCart}
                renderItem={({ item, index }) => {
                    return (
                        <View className={"flex-row items-center overflow-visible p-[20px] pb-[30px] pt-[30px] border-b-[4px] " + (index != currentCart.length - 1 ? "border-b-[rgba(0,0,0,0.1)]" : "border-b-[rgba(0,0,0,0.0)]")}>

                            <View className="rounded-[20px] overflow-hidden" style={styles.shadow}>
                                <Image className="w-[180px] h-[180px] " source={require("./assets/images/placeholder-item.png")} />
                            </View>

                            <View className="flex-1 ml-[40px] mr-[10px]">
                                <Text className=" text-fontColor text-[30px] font-semibold">{item.name}</Text>
                                <Text className=" text-[rgba(75,75,100,0.75)] text-[20px] mt-[5px] mb-[10px]">{item.rules}</Text>
                                <Text className=" text-[rgba(75,75,100,0.75)] text-[22px] font-semibold">${(item.price).toFixed(2)}</Text>
                            </View>

                            <View className="flex-row bg-[rgb(240,240,240)] p-[10px] items-center rounded-[20px]">
                                <TouchableOpacity onPress={() => { adjustCount(index, -1) }}>
                                    <Image source={item.count == 1 ? require("./assets/images/trash.png") : require("./assets/images/minus.png")} className="w-[25px] h-[25px]" />
                                </TouchableOpacity>

                                <Text className="text-[25px] ml-[20px] mr-[20px] font-semibold text-fontColor">{item.count}</Text>

                                <TouchableOpacity onPress={() => { adjustCount(index, 1) }}>
                                    <Image source={require("./assets/images/plus.png")} className="w-[25px] h-[25px]" />
                                </TouchableOpacity>

                            </View>


                        </View>
                    )
                }}
            />

            {/* footer */}
            <View className="p-[20px]  border-t-2 border-[rgb(0,0,0,0.0)]">
                <TouchableOpacity onPress={() => router.push("/payment")} className="flex-row justify-between p-[20px] pl-[40px] pr-[40px] bg-zorgoPurple w-[80%] m-auto rounded-[20px]" style={styles.shadow}>

                    <View className="flex-row itmes-center">
                        <Image className="w-[40px] h-[40px] mr-[10px]" source={require("./assets/images/dollar.png")} />
                        <Text className="text-white text-[25px] font-semibold">Proceed to Payment</Text>
                    </View>

                    <Text className="text-white text-[25px] font-semibold">$12.12</Text>
                </TouchableOpacity>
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
        elevation: 10
    }
})