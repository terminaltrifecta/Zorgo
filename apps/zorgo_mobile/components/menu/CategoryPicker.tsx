import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { Category } from "@zorgo/universal/interfaces";
import { ChevronDown, ChevronUp } from "lucide-react-native";

interface CategoryPickerProps {
    categories: Category[];
    value: number;
    onChange: (categoryId: number) => void;
}

export default function CategoryPicker({
    categories,
    value,
    onChange,
}: CategoryPickerProps) {
    const [open, setOpen] = useState(false);

    const selected = categories.find((c) => c.category_id === value);

    return (
        <View className="gap-2">
            <Text className="text-white/60">Category</Text>
            <View
                className={`overflow-hidden rounded-xl border-2 bg-lighterBg ${
                    open ? "border-faintWhite" : "border-transparent"
                }`}
            >
                <Pressable
                    className="p-4 flex-row items-center justify-between"
                    onPress={() => setOpen((prev) => !prev)}
                >
                    <Text className="text-white text-lg">
                        {selected?.name || "Select a category"}
                    </Text>
                    {open ? (
                        <ChevronUp color="white" size={20} />
                    ) : (
                        <ChevronDown color="white" size={20} />
                    )}
                </Pressable>

                {open ? (
                    <View className=" bg-primaryBg">
                        {categories.map((category) => (
                            <Pressable
                                key={category.category_id}
                                className={`p-3 px-6 ${
                                    category.category_id === value
                                        ? "hidden"
                                        : ""
                                }`}
                                onPress={() => {
                                    onChange(category.category_id);
                                    setOpen(false);
                                }}
                            >
                                <Text className="text-white text-xl">
                                    {category.name}
                                </Text>
                            </Pressable>
                        ))}
                    </View>
                ) : null}
            </View>
        </View>
    );
}
