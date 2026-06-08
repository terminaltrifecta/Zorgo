import "../../../global.css";
import { View } from "react-native";

import { useCallback, useMemo, useRef, useState } from "react";

import { MenuStore } from "@zorgo/universal";

import SearchBar from "./components/Search";
import Cart from "./components/Cart";
import Items, { type CategoryScrollTarget } from "./components/Items";

export default function Index() {
    const categories = MenuStore((state) => state.categories);

    // 0-based index into `categories` (the continuous list always renders every
    // category; this only drives the highlighted chip + scroll sync).
    const [currentCategory, setCurrentCategory] = useState(0);

    const [searchText, setSearchText] = useState("");

    const [scrollTarget, setScrollTarget] = useState<CategoryScrollTarget | null>(
        null,
    );
    const scrollNonce = useRef(0);

    const categoryTabs = useMemo(
        () =>
            categories.map((category) => ({
                label: category.name,
                key: String(category.category_id),
            })),
        [categories],
    );

    // Tap on a chip: jump the list to that category and clear any active search.
    const handleSelectCategory = useCallback((categoryIndex: number) => {
        setSearchText("");
        setCurrentCategory(categoryIndex);
        scrollNonce.current += 1;
        setScrollTarget({ categoryIndex, nonce: scrollNonce.current });
    }, []);

    // Scroll-driven: keep the highlighted chip in sync with the visible category.
    const handleVisibleCategoryChange = useCallback((categoryIndex: number) => {
        setCurrentCategory((prev) =>
            prev === categoryIndex ? prev : categoryIndex,
        );
    }, []);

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
                            onSelectCategory={handleSelectCategory}
                            currentCategory={currentCategory}
                        />
                    </View>

                    <View className="" style={{ flex: 1 }}>
                        <Items
                            searchText={searchText}
                            scrollTarget={scrollTarget}
                            onVisibleCategoryChange={handleVisibleCategoryChange}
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
