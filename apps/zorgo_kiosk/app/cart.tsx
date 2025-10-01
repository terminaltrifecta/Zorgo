import { Link, useRouter } from "expo-router";
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from "./components/Image";
import { Text, View, TextInput, Pressable, TouchableOpacity, TouchableHighlight, StyleSheet, ScrollView, FlatList } from "react-native";
import { useState, useCallback, useRef } from "react";
import type { ViewToken } from "react-native";
import React from "react";
import { useGetMenu, useGetCategoryData } from "./store/slices/menu"
import { MenuItem, Category as MenuCategory } from "./config/interfaces"
import useCart from "./store/slices/cart";

// im giving them unique ids because a customer can order the same item multiple time with different rules,
// so just using the name to differentiate them isn't enough
const cartExample = [
    { name:"Burger", rules: "This is a summary of the rules selected or wtv", price:5.00, count:1},
    { name:"Burger", rules: "Same name, different rules.", price:15.3, count:2},
]



export default function Cart() {
 
    const [currentCart, setCurrentCart] = useState(cartExample);

    const adjustCount = (ind:number, adjust:number) => {
        const temp = [...currentCart];
        temp[ind].count += adjust;

        if (temp[ind].count == -1) temp.splice(ind, 1);

        setCurrentCart(temp);
    }



    return (
        <SafeAreaView className="flex-1 bg-white">

            {/* top navbar */}
            <View className="p-[20px] bg-zorgoPurple  border-b-[1px] border-b-white">

                <Text className="ml-[5px] text-[40px] text-white font-bold text-center">Almost there...</Text>
            </View>

            {/* the actual menu items */}

            {/* iterates through each category 
            <FlatList
                className="flex-1 m-auto w-[100%] p-[50px]"
                
            />*/}

            {/* footer */}
            <View className="p-[20px]  border-t-2 border-[rgb(0,0,0,0.0)]">
                <TouchableOpacity className="flex-row justify-between p-[20px] pl-[40px] pr-[40px] bg-zorgoPurple w-[80%] m-auto rounded-[20px]" style={styles.shadow}>

                    <View className="flex-row itmes-center">
                        <Image className="w-[40px] h-[40px] mr-[10px]" source={require("./assets/images/cart.png")} />
                        <Text className="text-white text-[25px] font-semibold">Proceed to Payment</Text>
                    </View>

                    <Text className="text-white text-[25px] font-semibold">3 items</Text>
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