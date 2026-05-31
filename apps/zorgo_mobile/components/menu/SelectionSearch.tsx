import { useMemo, useState } from "react";
import {
    Pressable,
    ScrollView,
    Text,
    TextInput,
    View,
} from "react-native";
import type {
    Component,
    MenuItem,
    RuleComponent,
    RuleItem,
} from "@zorgo/universal/interfaces";
import MenuStore from "@zorgo/universal/store/MenuStore";
import ComponentIngredientStore from "@zorgo/universal/store/ComponentIngredientStore";
import { Search } from "lucide-react-native";
import { formFieldFullWidthClassName } from "../ui/inputStyles";

interface SelectionSearchProps {
    onSelect: (
        selection: RuleItem | RuleComponent,
        type: "item" | "component",
    ) => void;
}

export default function SelectionSearch({ onSelect }: SelectionSearchProps) {
    const items = MenuStore((state) => state.items);
    const components = ComponentIngredientStore((state) => state.components);

    const [selectionType, setSelectionType] = useState<"item" | "component">(
        "item",
    );
    const [query, setQuery] = useState("");

    const itemOptions = useMemo(() => {
        const options: { id: number; name: string }[] = [];
        items.forEach((menuItem: MenuItem) => {
            menuItem.variants.forEach((variant) => {
                options.push({
                    id: variant.item_id,
                    name: `${menuItem.name} - ${variant.name}`,
                });
            });
        });
        return options;
    }, [items]);

    const currentOptions = selectionType === "item" ? itemOptions : components;

    const filteredOptions =
        query === ""
            ? currentOptions.slice(0, 20)
            : currentOptions.filter((option: { id: number; name: string }) =>
                  option.name.toLowerCase().includes(query.toLowerCase()),
              );

    const handleSelect = (option: { id: number; name: string }) => {
        if (selectionType === "item") {
            const ruleItem: RuleItem = {
                item_id: option.id,
                name: option.name,
                quantity: 1,
                upcharge_price: 0,
            };
            onSelect(ruleItem, "item");
        } else {
            const ruleComponent: RuleComponent = {
                component_id: option.id,
                name: option.name,
                quantity: 1,
                upcharge_price: 0,
            };
            onSelect(ruleComponent, "component");
        }
        setQuery("");
    };

    const handleTypeChange = (type: "item" | "component") => {
        setSelectionType(type);
        setQuery("");
    };

    return (
        <View className="gap-4">
            <View className="flex-row gap-2">
                <Pressable
                    onPress={() => handleTypeChange("item")}
                    className={`flex-1 rounded-xl border-2 py-2 items-center ${
                        selectionType === "item"
                            ? "border-white bg-white"
                            : "border-faintWhite bg-transparent"
                    }`}
                >
                    <Text
                        className={`font-semibold ${
                            selectionType === "item"
                                ? "text-primaryBg"
                                : "text-white/60"
                        }`}
                    >
                        Items
                    </Text>
                </Pressable>
                <Pressable
                    onPress={() => handleTypeChange("component")}
                    className={`flex-1 rounded-xl border-2 py-2 items-center ${
                        selectionType === "component"
                            ? "border-white bg-white"
                            : "border-faintWhite bg-transparent"
                    }`}
                >
                    <Text
                        className={`font-semibold ${
                            selectionType === "component"
                                ? "text-primaryBg"
                                : "text-white/60"
                        }`}
                    >
                        Components
                    </Text>
                </Pressable>
            </View>

            <View className="relative">
                <Search
                    color="rgba(255,255,255,0.4)"
                    size={20}
                    style={{ position: "absolute", left: 16, top: 14, zIndex: 1 }}
                />
                <TextInput
                    className={`${formFieldFullWidthClassName} pl-12`}
                    placeholder={`Search ${selectionType === "item" ? "items" : "components"} to add...`}
                    placeholderTextColor="rgba(255,255,255,0.4)"
                    value={query}
                    onChangeText={setQuery}
                />
            </View>

            <ScrollView
                className="max-h-48 rounded-xl border border-faintWhite"
                keyboardShouldPersistTaps="handled"
            >
                {filteredOptions.length === 0 ? (
                    <Text className="text-white/60 p-4">
                        {query ? "No results found." : "Start typing to search."}
                    </Text>
                ) : (
                    filteredOptions.map((option) => (
                        <Pressable
                            key={`${selectionType}-${option.id}`}
                            className="p-4 border-b border-white/10"
                            onPress={() =>
                                handleSelect({
                                    id: option.id,
                                    name: option.name,
                                })
                            }
                        >
                            <Text className="text-white">{option.name}</Text>
                        </Pressable>
                    ))
                )}
            </ScrollView>
        </View>
    );
}
