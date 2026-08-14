import {
    View,
    TextInput,
    FlatList,
    Text,
    Pressable,
    type ScrollViewProps,
} from "react-native";
import { createElement, useCallback, useEffect, useRef } from "react";
import { Search, Xmark } from "iconoir-react-native";
import { twMerge } from "tailwind-merge";
import BrandingStore from "@zorgo/universal/store/BrandingStore";
import NativeWindScrollView from "@zorgo/native/components/NativeWindScrollView";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";

type CategoryTab = { label: string; key: string };

interface SearchBarProps {
    searchText: string;
    setSearchText: (text: string) => void;
    categories: CategoryTab[];
    onSelectCategory: (category: number) => void;
    currentCategory: number;
}

export default function SearchBar({
    searchText,
    setSearchText,
    categories,
    onSelectCategory,
    currentCategory,
}: SearchBarProps) {
    const primaryColor = BrandingStore(
        (state) => state.branding?.primary,
    );
    const primaryTextColor = BrandingStore(
        (state) => state.branding?.primaryForeground,
    );

    const listRef = useRef<FlatList<CategoryTab>>(null);

    // Keep the selected chip on screen whenever the selection changes (tap or scroll).
    // Deferred a tick so the target index is laid out before we scroll to it.
    useEffect(() => {
        if (currentCategory < 0 || currentCategory >= categories.length) return;
        const timeout = setTimeout(() => {
            listRef.current?.scrollToIndex({
                index: currentCategory,
                viewPosition: 0.5,
                animated: true,
            });
        }, 0);
        return () => clearTimeout(timeout);
    }, [currentCategory, categories.length]);

    // Horizontal chips are roughly even width; approximate offset is a safe fallback.
    const handleScrollToIndexFailed = useCallback(
        (info: { index: number; averageItemLength: number }) => {
            listRef.current?.scrollToOffset({
                offset: info.index * info.averageItemLength,
                animated: true,
            });
        },
        [],
    );

    const renderItem = useCallback(
        ({ item, index }: { item: CategoryTab; index: number }) => (
            <Pressable
                onPress={() => onSelectCategory(index)}
                className={twMerge(
                    "shrink-0 mr-2",
                    currentCategory === index ? "" : "opacity-50",
                )}
            >
                <Text
                    className="text-white text-xl font-semibold px-5 py-3"
                    numberOfLines={1}
                    ellipsizeMode="tail"
                >
                    {item.label}
                </Text>
                {currentCategory === index && (
                    <View
                        className="h-[3px] rounded-full"
                        style={{ backgroundColor: primaryColor }}
                    />
                )}
            </Pressable>
        ),
        [currentCategory, onSelectCategory, primaryColor],
    );

    return (
        <>
            <View className="flex-row items-center gap-2 mt-8 mb-2">
                <View className="flex-1 px-4 border-3 border-faintWhite rounded-2xl bg-lighterBg flex-row items-center gap-2">
                    <Search width={24} height={24} color="rgba(255,255,255,0.5)" />
                    <TextInput
                        className="flex-1 text-white text-xl p-3 pl-0"
                        onChangeText={setSearchText}
                        value={searchText}
                        placeholder="Search items..."
                        placeholderTextColor={"rgba(255,255,255,0.5)"}
                    />
                </View>
                {searchText.length > 0 && (
                    <AnimatedButton
                        className="w-12 h-12 items-center justify-center rounded-2xl border-3 border-faintWhite bg-primary"
                        onPress={() => setSearchText("")}
                    >
                        <Xmark width={20} height={20} color={primaryTextColor} strokeWidth={2} />
                    </AnimatedButton>
                )}
            </View>
            {createElement(FlatList<CategoryTab>, {
                ref: listRef,
                data: categories,
                keyExtractor: (item: CategoryTab) => item.key,
                horizontal: true,
                showsHorizontalScrollIndicator: false,
                onScrollToIndexFailed: handleScrollToIndexFailed,
                // Non-wrapped inner ScrollView so scrollToIndex works under NativeWind
                // (render-fn form for RN FlatList/VirtualizedList).
                renderScrollComponent: (props: ScrollViewProps) =>
                    createElement(NativeWindScrollView, props),
                renderItem,
            })}
        </>
    );
}
