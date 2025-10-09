import { useRouter, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from "./components/Image";
import { Text, View, TextInput, TouchableOpacity, StyleSheet, ScrollView } from "react-native";
import { useState, useEffect } from "react";
import React from "react";
import { MenuItem, Rule, Selection, RuleSelection, OrderItem } from "./config/interfaces";
import useCart from "./store/slices/cart";
import { useGetMenu } from "./store/menu";

export default function ItemCustomization() {
    const router = useRouter();
    const { item_id } = useLocalSearchParams<{ item_id: string }>(); 
    const menu = useGetMenu();
    const addItemToCart = useCart(state => state.addItemToCart);

    // Find the menu item from the store
    const menuItem = menu.find(item => item.item_id === parseInt(item_id || "0"));

    console.log("menuItem",menuItem);

    // If item not found, redirect back
    useEffect(() => {
        if (!menuItem) {
            router.back();
        }
    }, [menuItem]);

    // Don't render if no item found
    if (!menuItem) {
        return null;
    }
    const [quantity, setQuantity] = useState(1);
    const [comments, setComments] = useState("");
    const [selections, setSelections] = useState<Map<number, Selection[]>>(new Map());

    const handleSelection = (ruleId: number, rule: Rule, itemId: number, type: "item" | "component", upcharge: number) => {
        const current = selections.get(ruleId) || [];
        if (current.find(s => s.id === itemId && s.type === type)) return;

        let updated = [...current];
        if (current.length >= rule.max_selection) {
            if (rule.max_selection === 1) updated = [{ type, id: itemId, quantity: 1, upcharge }];
            else return;
        } else {
            updated.push({ type, id: itemId, quantity: 1, upcharge });
        }

        const newSelections = new Map(selections);
        newSelections.set(ruleId, updated);
        setSelections(newSelections);
    };

    const adjustQuantity = (ruleId: number, itemId: number, type: "item" | "component", delta: number) => {
        const newSelections = new Map(selections);
        const ruleSelections = newSelections.get(ruleId) || [];
        const index = ruleSelections.findIndex(s => s.id === itemId && s.type === type);
        if (index >= 0) {
            if (ruleSelections[index].quantity + delta <= 0) ruleSelections.splice(index, 1);
            else ruleSelections[index].quantity += delta;
        }
        setSelections(newSelections);
    };

    const getSelection = (ruleId: number, itemId: number, type: "item" | "component") =>
        (selections.get(ruleId) || []).find(s => s.id === itemId && s.type === type);

    const isValid = (rule?: Rule): boolean => {
        if (rule) {
            const count = (selections.get(rule.rule_id) || []).length;
            return count >= rule.min_selection && count <= rule.max_selection;
        }
        if (!menuItem.rules) return true;
        return menuItem.rules.every(r => isValid(r));
    };

    const calculateTotal = () => {
        let total = menuItem.price;
        selections.forEach(ruleSelections => ruleSelections.forEach(s => total += s.upcharge * s.quantity));
        return total * quantity;
    };

    const handleAddToCart = () => {
        if (!isValid()) return;
        addItemToCart({
            item_id: menuItem.item_id,
            name: menuItem.name,
            quantity,
            price: menuItem.price,
            selections: menuItem.rules.map(rule => ({ rule_id: rule.rule_id, selections: selections.get(rule.rule_id) || [] })),
            notes: comments.trim() || undefined
        });
        router.back();
    };

    const renderSelectionBox = (rule: Rule, id: number, type: "item" | "component", name: string, upcharge: number) => {
        const sel = getSelection(rule.rule_id, id, type);

        const handleMinusPress = () => adjustQuantity(rule.rule_id, id, type, -1);
        const handlePlusPress = () => adjustQuantity(rule.rule_id, id, type, 1);
        const handleBoxPress = () => handleSelection(rule.rule_id, rule, id, type, upcharge);

        return (
            <TouchableOpacity
                key={id}
                onPress={handleBoxPress}
                activeOpacity={sel ? 1 : 0.7}
                className={"p-[20px] rounded-[15px] mb-[15px] mr-[15px] flex-row items-center justify-between overflow-visible " + (sel ? "bg-zorgoPurple" : "bg-white")}
                style={[styles.shadow, { position: 'relative', minWidth: 200 }]}>
                {sel && <>
                    <TouchableOpacity
                        onPress={handleMinusPress}
                        activeOpacity={0.7}
                        className="absolute top-[5px] left-[5px] w-[20px] h-[20px] bg-white rounded-full justify-center items-center"
                        style={{ zIndex: 10 }}>
                        <Text className="text-zorgoPurple text-[16px] font-bold">−</Text>
                    </TouchableOpacity>
                    <View className="absolute top-[5px] right-[5px] items-center" style={{ zIndex: 10 }}>
                        <TouchableOpacity
                            onPress={handlePlusPress}
                            activeOpacity={0.7}
                            className="w-[20px] h-[20px] bg-white rounded-full justify-center items-center">
                            <Text className="text-zorgoPurple text-[16px] font-bold">+</Text>
                        </TouchableOpacity>
                        {sel.quantity > 1 && <Text className="text-white text-[16px] font-bold mt-[2px]">{sel.quantity - 1}</Text>}
                    </View>
                </>}
                <View className="flex-1">
                    <Text className={"text-[22px] font-semibold " + (sel ? "text-white" : "text-fontColor")}>{name}</Text>
                    {upcharge > 0 && <Text className={"text-[18px] " + (sel ? "text-white" : "text-fontColor")}>+${(upcharge / 100).toFixed(2)}</Text>}
                </View>
            </TouchableOpacity>
        );
    };

    return (
        <SafeAreaView className="flex-1 bg-white">
            <View className="p-[20px] bg-zorgoPurple border-b-[1px] border-b-white flex-row items-center">
                <TouchableOpacity onPress={() => router.back()}>
                    <View className="w-[60px] h-[60px] bg-fontColor rounded-[20px] justify-center items-center" style={styles.shadow}>
                        <Image className="w-[30px] h-[30px]" source={require("./assets/images/back.png")} />
                    </View>
                </TouchableOpacity>
                <View className="flex-1 ml-[20px]">
                    <Text className="text-[35px] text-white font-bold">{menuItem.name}</Text>
                    <Text className="text-[20px] text-white">${(menuItem.price / 100).toFixed(2)}</Text>
                </View>
            </View>

            <ScrollView className="flex-1 p-[50px]">
                {menuItem.rules?.map(rule => {
                    const valid = isValid(rule);
                    return (
                        <View key={rule.rule_id} className="mb-[40px]">
                            <View className="flex-row items-center justify-between mb-[20px]">
                                <Text className="text-[30px] font-bold text-fontColor">{rule.group_name}</Text>
                                <Text className="text-[18px] text-fontColor">
                                    {rule.min_selection === rule.max_selection ? `Select ${rule.min_selection}` : `Select ${rule.min_selection}-${rule.max_selection}`}
                                </Text>
                            </View>
                            {!valid && (
                                <View className="bg-red-50 p-[15px] rounded-[15px] mb-[20px]">
                                    <Text className="text-red-600 text-[18px]">
                                        Please select {rule.min_selection === rule.max_selection ? rule.min_selection : `${rule.min_selection}-${rule.max_selection}`} option{rule.max_selection > 1 ? 's' : ''}
                                    </Text>
                                </View>
                            )}
                            <View className="flex-row flex-wrap">
                                {rule.components?.map(c => renderSelectionBox(rule, c.component_id, "component", c.name, c.upcharge_price))}
                                {rule.items?.map(i => renderSelectionBox(rule, i.item_id, "item", i.name, i.upcharge_price))}
                            </View>
                        </View>
                    );
                })}

                <View className="mb-[20px]">
                    <Text className="text-[30px] font-bold text-fontColor mb-[20px]">Comments</Text>
                    <TextInput value={comments} onChangeText={setComments} placeholder="Any special requests..."
                        placeholderTextColor="rgba(75,75,100,0.4)" multiline numberOfLines={4}
                        className="bg-white p-[20px] rounded-[15px] text-[20px] text-fontColor" style={styles.shadow} textAlignVertical="top" />
                </View>
            </ScrollView>

            <View className="p-[20px] border-t-2 border-[rgb(0,0,0,0.0)]">
                <View className="flex-row items-center justify-center mb-[20px]">
                    <Text className="text-[25px] font-semibold text-fontColor mr-[20px]">Quantity:</Text>
                    <View className="flex-row bg-[rgb(240,240,240)] p-[10px] items-center rounded-[20px]">
                        <TouchableOpacity onPress={() => setQuantity(Math.max(1, quantity - 1))}>
                            <Image source={require("./assets/images/minus.png")} className="w-[25px] h-[25px]"/>
                        </TouchableOpacity>
                        <Text className="text-[25px] ml-[20px] mr-[20px] font-semibold text-fontColor">{quantity}</Text>
                        <TouchableOpacity onPress={() => setQuantity(quantity + 1)}>
                            <Image source={require("./assets/images/plus.png")} className="w-[25px] h-[25px]"/>
                        </TouchableOpacity>
                    </View>
                </View>

                <TouchableOpacity onPress={handleAddToCart} disabled={!isValid()}
                    className={"flex-row justify-between p-[20px] pl-[40px] pr-[40px] w-[80%] m-auto rounded-[20px] " + (isValid() ? "bg-zorgoPurple" : "bg-[rgb(200,200,200)]")}
                    style={styles.shadow}>
                    <View className="flex-row items-center">
                        <Image className="w-[40px] h-[40px] mr-[10px]" source={require("./assets/images/cart.png")} />
                        <Text className="text-white text-[25px] font-semibold">Add to Cart</Text>
                    </View>
                    <Text className="text-white text-[25px] font-semibold">${(calculateTotal() / 100).toFixed(2)}</Text>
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
