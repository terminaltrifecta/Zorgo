// pos cart

import "../../../global.css";
import { View } from "react-native";

import { useState, useCallback } from "react";

import { MenuStore } from "@zorgo/universal";

import SearchBar from "./components/Search";
import Cart from "./components/Cart";
import Items from "./components/Items";

export default function Index() {
    const categories = MenuStore((state) => state.categories);

    const [currentCategory, setCurrentCategory] = useState(0);

    const onViewableItemsChanged = useCallback(({ viewableItems }: any) => {
        if (viewableItems && viewableItems.length > 0) {
            setCurrentCategory(viewableItems[0].index ?? 0);
        }
    }, []);

    const [searchText, setSearchText] = useState("");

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
                            categories={[
                                "All",
                                ...categories.map((category) => category.name),
                            ]}
                            setCurrentCategory={setCurrentCategory}
                            currentCategory={currentCategory}
                        />
                    </View>

                    <View className="" style={{ flex: 1 }}>
                        <Items
                            searchText={searchText}
                            currentCategory={currentCategory}
                            onViewableItemsChanged={onViewableItemsChanged}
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
