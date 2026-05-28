// pos cart

import "../../../global.css";
import { View } from "react-native";

import { useMemo, useState } from "react";

import { MenuStore } from "@zorgo/universal";

import SearchBar from "./components/Search";
import Cart from "./components/Cart";
import Items from "./components/Items";

export default function Index() {
    const categories = MenuStore((state) => state.categories);

    const [currentCategory, setCurrentCategory] = useState(0);

    const [searchText, setSearchText] = useState("");

    const categoryTabs = useMemo(() => {
        const categoryNameCounts = new Map<string, number>();
        const duplicateCategoryNames = new Set<string>();

        for (const category of categories) {
            const count = categoryNameCounts.get(category.name) ?? 0;
            categoryNameCounts.set(category.name, count + 1);
            if (count > 0) {
                duplicateCategoryNames.add(category.name);
            }
        }

        categoryNameCounts.clear();

        return [
            { label: "All", key: "All" },
            ...categories.map((category) => {
                const count = (categoryNameCounts.get(category.name) ?? 0) + 1;
                categoryNameCounts.set(category.name, count);

                return {
                    label: category.name,
                    key: duplicateCategoryNames.has(category.name)
                        ? `${category.name}-${count}`
                        : category.name,
                };
            }),
        ];
    }, [categories]);

    return (
		<View className="flex-1 flex-col bg-primaryBg">
            <View className=" flex-row" style={{ flex: 16 }}>
                <View
                    className="flex flex-col"
                    style={{ flex: 3, flexBasis: 0, minWidth: 0 }}
                >
                    <View className="px-8 bg-primaryBg border-b-0 border-faintWhite">
                        <SearchBar
                            searchText={searchText}
                            setSearchText={setSearchText}
                            categories={categoryTabs}
                            setCurrentCategory={setCurrentCategory}
                            currentCategory={currentCategory}
                        />
                    </View>

                    <View className="" style={{ flex: 1 }}>
                        <Items
                            searchText={searchText}
                            currentCategory={currentCategory}
                            onClearSearch={() => setSearchText("")}
                        />
                    </View>
                </View>

                <View
                    className="p-8 bg-darkerBg"
                    style={{ flex: 1, flexBasis: 0, minWidth: 0 }}
                >
                    <Cart />
                </View>
            </View>
        </View>
    );
}
