import "../../global.css";
import {
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
    Image,
    TextInput,
    Pressable,
    FlatList,
    Animated,
} from "react-native";

import MenuItem from "../components/MenuItem";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import * as ScreenOrientation from "expo-screen-orientation";
import { Href, Link } from "expo-router";
import { Platform } from "react-native";

import { SafeAreaProvider } from "react-native-safe-area-context";
import { format, isSameDay, startOfDay } from "date-fns";
import { calculateOrderTotal, ItemVariant, MenuStore } from "@zorgo/universal";
import { CartStore, Category } from "@zorgo/universal";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";

import { openEditItemModal, openVariantSelectionModal } from "../components/ModalMounter";


// should be in index
if (Platform.OS !== "web") {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
}


export default function Index() {

    // data n stuff
    const categories = MenuStore((state) => state.categories);
    const items = MenuStore((state) => state.items);
    const cart = CartStore((state) => state.workingOrder);
    const subtotal = calculateOrderTotal(cart)
    const total = subtotal * 1.06;

    const menu = useMemo(() => {
        return categories.map((category: Category) => {
            return {
                ...category,
                items: items.filter((item) => item.category_id === category.category_id),
            };
        });
    }, [items, categories]);



    // ui states
    const [currentCategory, setCurrentCategory] = useState(0);

    // Modal flow is handled by ModalStore + ModalMounter now (no local “selectedItem” overlay state)


    const onViewableItemsChanged = useCallback(({ viewableItems }: any) => {
        if (viewableItems && viewableItems.length > 0) {
            setCurrentCategory(viewableItems[0].item.category_id ?? 0);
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
                    renderItem={({ item: menuItem, index }) => {

                        // break items into rows of 3 while filtering by search, makes spacing easier to control
                        const menuItems = [];
                        let curRow = [];
                        for (let i = 0; i < (menuItem.items).length; i++) {

                            const itemNameLower = (menuItem.items as any)[i].name.toLowerCase();
                            if (itemNameLower.includes(searchText.toLowerCase())) {
                                curRow.push((menuItem.items as any)[i]);
                            }


                            if (curRow.length === 3 || i === (menuItem.items as any).length - 1) {
                                if (curRow.length > 0) menuItems.push(curRow);
                                curRow = [];
                            }
                        }

                        return (
                            <View key={index}>
                                <Text style={[styles.categoryTitle, { color: BLACK }]}>{menuItem.name}</Text>
                                {menuItems.map((row) =>
                                    <View style={{ flexDirection: "row", justifyContent: "center", marginLeft: -10 }}>

                                        <MenuItem itemVariant={row[0]} onPress={() => openVariantSelectionModal((row[0] as any).base_item_id)} />
                                        {row.length > 1 ? <MenuItem itemVariant={row[1]} onPress={() => openVariantSelectionModal((row[1] as any).base_item_id)} /> : <View />}
                                        {row.length > 2 ? <MenuItem itemVariant={row[2]} onPress={() => openVariantSelectionModal((row[2] as any).base_item_id)} /> : <View />}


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
                        <AnimatedButton onPress={() => {
                            const base = (items as any[]).find((m) =>
                                (m?.variants ?? []).some((v: any) => v?.item_id === item.item_id)
                            );
                            const variant = (base?.variants ?? []).find((v: any) => v?.item_id === item.item_id);

                            if (base?.base_item_id && variant) {
                                openEditItemModal(variant, base.base_item_id, item, index);
                                return;
                            }

                            console.warn("[POS] Could not resolve variant/baseItemId for cart item", {
                                item_id: item.item_id,
                                name: item.name,
                            });
                        }}>
                            {/*make this into its own component */}
                            <View key={index} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 20, borderBottomColor: BLACK_15, borderBottomWidth: 2, }}>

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

                            </View>
                        </AnimatedButton>}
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

            {/* Modal is rendered globally by <ModalMounter /> in `app/_layout.tsx` */}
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
