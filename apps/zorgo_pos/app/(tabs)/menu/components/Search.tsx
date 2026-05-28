import { View, TextInput, FlatList, Text, Pressable } from "react-native";
import { Search } from "iconoir-react-native";
import { twMerge } from "tailwind-merge";
import BrandingStore from "@zorgo/universal/store/BrandingStore";

interface SearchBarProps {
    searchText: string;
    setSearchText: (text: string) => void;
    categories: { label: string; key: string }[];
    setCurrentCategory: (category: number) => void;
    currentCategory: number;
}

export default function SearchBar({
    searchText,
    setSearchText,
    categories,
    setCurrentCategory,
    currentCategory,
}: SearchBarProps) {
    const primaryColor = BrandingStore(
        (state) => state.branding?.primary_color,
    );

    return (
        <>
            <View className="px-4 border-3 border-faintWhite rounded-2xl bg-lighterBg flex-row items-center gap-2 mt-8 mb-2">
                <Search width={24} height={24} color="rgba(255,255,255,0.5)" />
                <TextInput
                    className="text-white text-xl p-3 pl-0"
                    onChangeText={setSearchText}
                    value={searchText}
                    placeholder="Search items..."
                    placeholderTextColor={"rgba(255,255,255,0.5)"}
                />
            </View>
            <FlatList
                data={categories}
                keyExtractor={(item) => item.key}
                horizontal={true}
                renderItem={({ item, index }) => (
                    <Pressable
                        onPress={() => { setCurrentCategory(index); setSearchText(""); }}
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
                )}
            />
        </>
    );
}
