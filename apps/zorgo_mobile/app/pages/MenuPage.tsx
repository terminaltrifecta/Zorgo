import {
    View,
    Text,
    TextInput,
    ScrollView,
    ActivityIndicator,
    Pressable,
} from "react-native";
import { useEffect, useMemo, useState } from "react";
import { Search, Plus, Pencil } from "lucide-react-native";
import MenuStore from "@zorgo/universal/store/MenuStore";
import LocationStore from "@zorgo/universal/store/LocationStore";
import { theme } from "../../constants/theme";
import ComponentIngredientStore from "@zorgo/universal/store/ComponentIngredientStore";
import {
    openCategoryModal,
    openItemModal,
} from "../../components/menu/menuModalHelpers";

export default function MenuPage() {
    const [searchQuery, setSearchQuery] = useState("");
    const [menuLoading, setMenuLoading] = useState(false);

    const franchiseId = LocationStore((state) => state.franchiseId);
    const items = MenuStore((state) => state.items);
    const categories = MenuStore((state) => state.categories).filter(
        (c) => c.name?.trim().toLowerCase() !== "catering",
    );

    useEffect(() => {
        if (!franchiseId) return;

        let cancelled = false;

        const loadMenu = async () => {
            setMenuLoading(true);
            MenuStore.getState().setFranchiseId(franchiseId);
            await MenuStore.getState().refreshLocalMenu();
            if (cancelled) return;
            MenuStore.getState().menuChangeListener();
            MenuStore.getState().promotionsChangeListener();
            ComponentIngredientStore.getState().start();
            setMenuLoading(false);
        };

        void loadMenu();

        return () => {
            cancelled = true;
        };
    }, [franchiseId]);

    const categorizedItems = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        const groups = categories.map((category) => ({
            category,
            items: items.filter(
                (item) =>
                    item.category_id === category.category_id &&
                    item.name.toLowerCase().includes(query),
            ),
        }));

        if (query) {
            return groups.filter((group) => group.items.length > 0);
        }

        return groups;
    }, [categories, items, searchQuery]);

    return (
        <View className="flex-1 gap-4">
            {menuLoading ? (
                <View className="flex-1 items-center justify-center">
                    <ActivityIndicator color={theme.white} size="large" />
                </View>
            ) : (
                <ScrollView
                    className="flex-1"
                    contentContainerClassName="gap-8 pb-4"
                    showsVerticalScrollIndicator={false}
                >
                    <View className="gap-2">
                        <Text className="text-white text-4xl font-bold">
                            Menu
                        </Text>
                        <Text className="text-white text-lg opacity-75">
                            Create categories, add items, and manage variants
                            and modifications.
                        </Text>
                    </View>
                    {/* Search bar and new category button */}
                    <View className="gap-4">
                        <View className="border-faintWhite border-2 rounded-full flex-row items-center gap-2 px-4">
                            <Search
                                color="rgba(255,255,255,0.5)"
                                strokeWidth={2}
                                width={25}
                                height={25}
                            />
                            <TextInput
                                placeholder="Search items..."
                                placeholderTextColor={"rgba(255,255,255,0.4)"}
                                value={searchQuery}
                                onChangeText={setSearchQuery}
                                className="flex-1 text-xl text-white py-3"
                            />
                        </View>

                        {!franchiseId ? (
                            <Text className="text-white/60 text-lg">
                                Select a franchise on the Account tab to view
                                the menu.
                            </Text>
                        ) : null}
                        <Pressable
                            className="self-start flex-row items-center gap-2 bg-white rounded-full p-3 px-4 pr-6 border-faintWhite"
                            onPress={() => openCategoryModal()}
                        >
                            <Plus
                                color="black"
                                strokeWidth={2}
                                width={25}
                                height={25}
                            />
                            <Text className="text-primaryBg text-xl font-semibold">
                                New Category
                            </Text>
                        </Pressable>
                    </View>

                    {categorizedItems.map((group) => (
                        <>
                            <View
                                key={group.category.category_id}
                                className="gap-4 mt-8"
                            >
                                <View className="flex-row items-center justify-between">
                                    <Text className="text-white text-2xl opacity-75">
                                        {group.category.name}
                                    </Text>
                                    <View className="flex-row items-center gap-2">
                                        <Pressable
                                            className="bg-primaryBg rounded-full p-3"
                                            onPress={() =>
                                                openItemModal(
                                                    undefined,
                                                    group.category.category_id,
                                                )
                                            }
                                        >
                                            <Plus
                                                color="white"
                                                strokeWidth={2}
                                                width={20}
                                                height={20}
                                            />
                                        </Pressable>
                                        <Pressable
                                            className="bg-primaryBg rounded-full p-3"
                                            onPress={() =>
                                                openCategoryModal(
                                                    group.category.category_id,
                                                )
                                            }
                                        >
                                            <Pencil
                                                color="white"
                                                strokeWidth={2}
                                                width={20}
                                                height={20}
                                            />
                                        </Pressable>
                                    </View>
                                </View>
                                <View className="h-[1px] bg-white/10 w-full" />

                                {group.items.length === 0 ? (
                                    <View className="rounded-xl border border-faintWhite bg-darkerBg/60 p-5">
                                        <Text className="text-white/60">
                                            No items in this category.
                                        </Text>
                                    </View>
                                ) : (
                                    <View className="gap-4">
                                        {group.items.map((item) => (
                                            <Pressable
                                                key={item.base_item_id}
                                                className="gap-1 py-2"
                                                onPress={() =>
                                                    openItemModal(
                                                        item.base_item_id,
                                                        group.category
                                                            .category_id,
                                                    )
                                                }
                                            >
                                                <Text className="text-white text-xl font-medium capitalize">
                                                    {item.name}
                                                </Text>
                                                <Text className="text-white text-lg opacity-50">
                                                    {item.variants.length}{" "}
                                                    variant
                                                    {item.variants.length === 1
                                                        ? ""
                                                        : "s"}
                                                </Text>
                                            </Pressable>
                                        ))}
                                    </View>
                                )}
                            </View>
                        </>
                    ))}
                </ScrollView>
            )}
        </View>
    );
}
