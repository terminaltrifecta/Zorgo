import "../../global.css";
import {
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
    Image,
    TextInput,
    Pressable,
    FlatList
} from "react-native";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import * as ScreenOrientation from "expo-screen-orientation";
import { Href, Link } from "expo-router";
import { Platform } from "react-native";

import { SafeAreaProvider } from "react-native-safe-area-context";
import { format, isSameDay, startOfDay } from "date-fns";
import { calculateOrderTotal, ItemVariant, MenuStore } from "@zorgo/universal";
import { CartStore, Category } from "@zorgo/universal";


if (Platform.OS !== "web") {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
}



function MenuItem({ itemVariant }: { itemVariant: ItemVariant }) {
    return (
        <TouchableOpacity style={[styles.menuItem, styles.shadow]}>
            <Text style={{ fontSize: 20, color: "rgb(75,75,100)", fontWeight: 600 }}>{itemVariant.name}</Text>
            <Text style={{ fontSize: 20, color: "rgba(75,75,100,.5)", fontWeight: 600 }}>${(itemVariant.price! / 100).toFixed(2) ?? "no price"}</Text>
        </TouchableOpacity>
    )
}



export default function Index() {



    const categories = MenuStore((state) => state.categories);
    const items = MenuStore((state) => state.items);

    const menu = useMemo(() => {
        return categories.map((category: Category) => {
            const categoryVariants = items.filter((item) => item.base_item_id === category.category_id).flatMap((item) => item.variants);
            return {
                ...category,
                variants: categoryVariants,
            };
        });
    }, [items, categories]);

    const cart = CartStore((state) => state.workingOrder);

    const subtotal = calculateOrderTotal(cart)
    const total = subtotal * 1.06;

    // tracking currently viewed category
    const [currentCategory, setCurrentCategory] = useState(0);

    const onViewableItemsChanged = useCallback(({ viewableItems }: any) => {
        if (viewableItems && viewableItems.length > 0) {
            setCurrentCategory(viewableItems[0].index);
        }
    }, []);

    const flatListRef = useRef<FlatList>(null);
    const scrollToIndex = (index: number) => {
        flatListRef.current?.scrollToIndex({
            animated: true,
            index: index,
            viewOffset: 0,
            viewPosition: 0,
        });
        console.log("please work why don't you work");

    }

    const categoryScrollRef = useRef<FlatList>(null);

    useEffect(() => {
        setTimeout(function () {
            categoryScrollRef.current?.scrollToIndex({
                animated: true,
                index: currentCategory,
                viewPosition: 0, // Position at the left edge
            });
        }, 100);
    }, [currentCategory]);


    // style constants, will be plugged into

    const PRIMARY = "rgb(157,67,255)";
    const ON_PRIMARY = "white";
    const BLACK = "rgb(75,75,100)";
    const BLACK_50 = "rgba(75,75,100,.5)";
    const BLACK_15 = "rgba(75,75,100,.15)";
    const SECONDARY_BG = "rgb(235,235,235)";


    const [searchText, setSearchText] = useState("");


    return (

        <SafeAreaProvider style={styles.body}>
            <View style={styles.menu}>

                {/* Search bar */}
                <View style={[styles.searchBar, { borderColor: BLACK_15 }]}>
                    <TextInput
                        style={{ color: BLACK, fontSize: 20 }}
                        onChangeText={setSearchText}
                        value={searchText}
                        placeholder="Search items..."
                    />
                </View>

                {/* Categories */}

                <View style={{ paddingHorizontal: 30, marginBottom: 10 }}>
                    <FlatList
                        ref={categoryScrollRef}
                        style={{ overflow: "hidden", borderRadius: 10 }}
                        data={categories}
                        horizontal={true}
                        renderItem={({ item: category, index }) =>
                            <Pressable
                                key={index}
                                onPress={() => scrollToIndex(index)}
                                style={[
                                    styles.categoryButton,
                                    (index == currentCategory ? { backgroundColor: BLACK } : { backgroundColor: SECONDARY_BG }),
                                ]}
                            >
                                <Text
                                    style={[
                                        { fontSize: 20, fontWeight: 600 },
                                        (index == currentCategory ? { color: "rgb(255,255,255)" } : { color: BLACK })
                                    ]}
                                >{category.name}</Text>
                            </Pressable>
                        }
                    />
                </View>


                {/* Items */}
                <FlatList
                    ref={flatListRef}
                    style={{ flex: 1, paddingHorizontal: 30 }}
                    data={menu}
                    viewabilityConfig={{ itemVisiblePercentThreshold: 50 }}
                    onViewableItemsChanged={onViewableItemsChanged}
                    onScrollToIndexFailed={(info) => {
                        // wait for layout, then retry
                        console.log("test")
                        setTimeout(() => {
                            flatListRef.current?.scrollToIndex({
                                index: info.index,
                                animated: true,
                            });
                        }, 50);
                    }}
                    renderItem={({ item, index }) => {

                        // break items into rows of 3 while filtering by search, makes spacing easier to control
                        const menuItems = [];
                        let curRow = [];
                        for (let i = 0; i < (item.variants as any).length; i++) {

                            const itemNameLower = (item.variants as any)[i].name.toLowerCase();
                            if (itemNameLower.includes(searchText.toLowerCase())) {
                                curRow.push((item.variants as any)[i]);
                            }


                            if (curRow.length === 3 || i === (item.variants as any).length - 1) {
                                if (curRow.length > 0) menuItems.push(curRow);
                                curRow = [];
                            }
                        }

                        return (
                            <View key={index}>
                                <Text style={[styles.categoryTitle, { color: BLACK }]}>{item.name}</Text>
                                {menuItems.map((row) =>
                                    <View style={{ flexDirection: "row", justifyContent: "center", marginLeft: -10 }}>

                                        <MenuItem itemVariant={row[0]} />
                                        {row.length > 1 ? <MenuItem itemVariant={row[1]} /> : <View style={[styles.menuItem, { opacity: 0 }]} />}
                                        {row.length > 2 ? <MenuItem itemVariant={row[2]} /> : <View style={[styles.menuItem, { opacity: 0 }]} />}


                                    </View>
                                )}
                            </View>)

                    }}
                />

            </View>

            {/* Cart */}
            <View style={styles.cart}>
                <FlatList
                    data={cart.items}
                    renderItem={({ item, index }) =>

                        <View key={index} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 20, borderBottomColor: BLACK_15, borderBottomWidth: 2 }}>

                            <View>
                                <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 10 }}>
                                    <Text style={{ fontSize: 20, color: BLACK, fontWeight: 600, marginRight: 20 }}>{item.name}</Text>
                                    <Text style={{ fontSize: 16, color: BLACK_50, fontWeight: 600 }}>${(item.quantity * item.price).toFixed(2)}</Text>
                                </View>
                                <Text style={{ fontSize: 16, color: BLACK_50, width: 200 }}>{item.selections?.map((selection) => selection.group_name).join(", ")}</Text>
                            </View>

                            <View style={{ alignItems: "center", marginLeft: 20 }}>
                                <Text style={{ fontSize: 20, color: BLACK, fontWeight: 600 }}>+</Text>
                                <Text style={{ fontSize: 20, color: BLACK, fontWeight: 600 }}>{item.quantity}</Text>
                                <Text style={{ fontSize: 20, color: BLACK, fontWeight: 600 }}>-</Text>
                            </View>

                        </View>}
                />

                <View>

                    <TouchableOpacity style={{ backgroundColor: SECONDARY_BG, padding: 10, borderRadius: 18, marginBottom: 10 }}>
                        <Text style={{ fontSize: 20, color: BLACK_50, fontWeight: 600, textAlign: "center" }}>2 active promotions</Text>
                    </TouchableOpacity>

                    <Link href={"/payment" as Href}>
                        <View style={[{ backgroundColor: PRIMARY, flexDirection: "row", justifyContent: "center", padding: 20, borderRadius: 18 }, styles.shadow]}>
                            <Text style={{ fontSize: 20, color: ON_PRIMARY, fontWeight: 600 }}>Pay a discount!!!!</Text>
                            <Text style={{ fontSize: 20, color: ON_PRIMARY, opacity: .5, fontWeight: 600, textDecorationLine: "line-through", marginLeft: 10 }}>$discount!!!!</Text>
                        </View>
                    </Link>

                </View>
            </View>
        </SafeAreaProvider>

    );
}

const styles = StyleSheet.create({
    body: {
        flex: 1,
        backgroundColor: "white",
        flexDirection: "row",
        marginTop: 10,
    },
    menu: {
        flex: 3,
        paddingBottom: 30,
    },
    searchBar: {
        paddingHorizontal: 10,
        borderWidth: 2,
        borderRadius: 18,
        marginBottom: 10,
        marginHorizontal: 30,
        marginTop: 30,
    },
    categoryButton: {
        padding: 10,
        paddingHorizontal: 20,
        marginRight: 10,
        borderRadius: 18,
    },

    categoryTitle: {
        fontSize: 32,
        fontWeight: 700,
        marginTop: 30,
        marginBottom: 10,
    },

    menuItem: {
        flex: 1,
        margin: 10,
        padding: 15,
        borderColor: "rgba(75,75,100,.1)",
        borderWidth: 2,
        borderRadius: 18,
        backgroundColor: "white"
    },

    cart: {
        flex: 1,
        padding: 30,
        borderLeftWidth: 2,
        borderLeftColor: "rgb(75,75,100,.15)"
    },

    shadow: {
        shadowColor: "rgba(75,75,100,.5)",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0,
        shadowRadius: 10,
        elevation: 10,
    },

});
