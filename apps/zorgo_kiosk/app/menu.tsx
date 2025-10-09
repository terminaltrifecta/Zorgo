import { Link, useRouter } from "expo-router";
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from "./components/Image";
import { Text, View, TextInput, Pressable, TouchableOpacity, TouchableHighlight, StyleSheet, ScrollView, FlatList } from "react-native";
import NumpadKey from "./components/NumpadKey";
import NumberInputBox from "./components/NumberInputBox";
import { useState, useCallback, useRef } from "react";
import type { ViewToken } from "react-native";
import React from "react";
import { useGetMenu, useGetCategoryData } from "./store/menu"
import { MenuItem, Category as MenuCategory } from "./config/interfaces"
import useCart from "./store/slices/cart";



export default function Name() {
    const router = useRouter();
    //pulls real menu data from zustand and combines it with the categories
    const menu: MenuItem[] = useGetMenu();
    const categories: MenuCategory[] = useGetCategoryData();
    const customer = useCart(state => state.workingOrder.customer);
    const cartItems = useCart(state => state.workingOrder.items);

    const getTotalItemCount = () => {
        return cartItems.reduce((total, item) => total + item.quantity, 0);
    };


    const combinedMenu = categories.map(category => ({
        name: category.name,
        items: menu.filter(item => item.category_id === category.category_id)
    }));
    const [search, setSearch] = useState("");
    const [category, setCategory] = useState(0)

    const flatListRef = useRef<FlatList<any>>(null);
    const handleScrollToIndex = (index: number) => {
        flatListRef.current?.scrollToIndex({ animated: true, index: index });
    };

    // adjusted the types to the ones we used
    const onViewableItemsChanged = useCallback(
        (info: { viewableItems: ViewToken<{ name: MenuCategory["name"]; items: MenuItem[]; }>[]; changed: ViewToken<{ name: MenuCategory["name"]; items: MenuItem[]; }>[] }) => {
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


    return (
        <SafeAreaView className="flex-1 bg-white">

            {/* top navbar */}
            <View className="p-[20px] bg-zorgoPurple  border-b-[1px] border-b-white">

                <Text className="mb-[20px] ml-[5px] text-[40px] text-white font-bold">Welcome back, {customer.first_name}</Text>

                <View className="flex-row items-center justify-center">



                    {/* search bar*/}
                    <TextInput
                        placeholder="Search items..."
                        placeholderTextColor={"rgba(0,0,0,0.4)"}
                        value={search} onChangeText={setSearch}
                        className="flex-1 bg-white rounded-[20px] h-[60px] pl-[20px] text-[18px] text-fontColor"
                        style={styles.shadow} />

                </View>

                {/* Category selector */}
                <FlatList
                    className="mt-[30px] w-[100%]"
                    horizontal={true}
                    data={categories}
                    renderItem={({ item, index }) => {
                        return (

                            <TouchableOpacity
                                key={index}
                                className={"rounded-[15px] p-[10px] pl-[20px] pr-[20px] mr-[20px] h-[60px] justify-center" + (index == category ? " bg-[rgb(100,42,153)]" : " bg-[rgb(255,255,255)]")}
                                onPress={() => handleScrollToIndex(index)}>

                                <Text className={"font-semibold text-[20px]" + (index == category ? " text-white" : " text-fontColor")}>{item.name}</Text>

                            </TouchableOpacity>
                        )
                    }}

                />
            </View>

            {/* the actual menu items */}

            {/* iterates through each category */}
            <FlatList
                ref={flatListRef}
                className="flex-1 m-auto w-[100%] p-[50px]"
                viewabilityConfig={{ itemVisiblePercentThreshold: 50 }}
                onViewableItemsChanged={onViewableItemsChanged}
                data={combinedMenu}
                renderItem={({ item: category, index }) => {

                    {/* check if the category is empty so we don't have to display it*/ }
                    let empty = true;
                    for (let i of category.items) {
                        if (i.name.toLowerCase().includes(search.toLowerCase())) {
                            empty = false;
                            break;
                        }
                    }
                    if (empty) {
                        return (<></>)
                    }

                    {/* we unfortunately have to split the items into rows of 3 so we can have custom even spacing */ }
                    const rows = [];
                    let curRow = []
                    for (let i = 0; i < category.items.length; i++) {
                        if (curRow.length == 3) {
                            rows.push(curRow);
                            curRow = [];
                        }
                        if (category.items[i].name.toLowerCase().includes(search.toLowerCase())) curRow.push(category.items[i]);

                    }
                    while (curRow.length < 3) curRow.push("none");
                    rows.push(curRow);

                    return (
                        <>
                            <Text className="text-[35px] font-bold mb-[30px] text-fontColor">{category.name}</Text>
                            {/* iterates through each row */}
                            <FlatList
                                data={rows}
                                renderItem={({ item: row }) => {
                                    return (

                                        <View className="flex-row justify-between w-[100%]">
                                            {row.map((item, item_index) => (
                                                typeof item === "string" ? (
                                                    <View key={item_index} className="bg-transparent w-[210px] rounded-[15px]" />
                                                ) : (
                                                    <TouchableOpacity
                                                        key={item.item_id}
                                                        className="bg-white rounded-[15px] mb-[50px]"
                                                        style={styles.shadow}
                                                        onPress={() => router.push(`/itemCustomization?item_id=${item.item_id}`)}>

                                                        <Image className="w-[210px] h-[210px] rounded-[15px]" source={require("./assets/images/placeholder-item.png")} />
                                                        <View className="p-[15px] w-[210] flex-1">
                                                            <Text className=" text-fontColor text-[20px] font-semibold flex-1 mb-[10px]">{item.name}</Text>
                                                            {/* <Text className=" text-[rgba(75,75,100,0.5)] mt-[10px] mb-[5px]">{item.description}</Text>*/}
                                                            <Text className=" text-[rgb(75,75,100,0.8)] text-[20px] font-semibold">${(item.price/100).toFixed(2)}</Text>
                                                        </View>
                                                    </TouchableOpacity>
                                                )
                                            ))}
                                        </View>


                                    )
                                }}
                            />
                        </>

                    )
                }}
            />

            {/* footer */}
            <View className="p-[20px]  border-t-2 border-[rgb(0,0,0,0.0)]">
                <TouchableOpacity onPress={() => router.push("/cart")} className="flex-row justify-between p-[20px] pl-[40px] pr-[40px] bg-zorgoPurple w-[80%] m-auto rounded-[20px]" style={styles.shadow}>

                    <View className="flex-row itmes-center">
                        <Image className="w-[40px] h-[40px] mr-[10px]" source={require("./assets/images/cart.png")} />
                        <Text className="text-white text-[25px] font-semibold">View Cart</Text>
                    </View>

                    <Text className="text-white text-[25px] font-semibold">{getTotalItemCount()} items</Text>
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