import { useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import type { Category } from "@zorgo/universal/interfaces";
import { ChevronDown } from "lucide-react-native";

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
    const [query, setQuery] = useState("");
    const [open, setOpen] = useState(false);

    const selected = categories.find((c) => c.category_id === value);

    const filtered = useMemo(
        () =>
            categories.filter((c) =>
                c.name.toLowerCase().includes(query.trim().toLowerCase()),
            ),
        [categories, query],
    );

    return (
        <View className="gap-2">
            <Text className="text-white/60">Category</Text>
            <Pressable
                className="rounded-xl bg-lighterBg p-4 flex-row items-center justify-between"
                onPress={() => setOpen((prev) => !prev)}
            >
                <Text className="text-white text-lg">
                    {selected?.name || "Select a category"}
                </Text>
                <ChevronDown color="white" size={20} />
            </Pressable>

            {open ? (
                <View className="gap-2 rounded-xl border border-faintWhite p-2">
                    <TextInput
                        className="rounded-lg bg-primaryBg p-3 text-white"
                        placeholder="Filter categories..."
                        placeholderTextColor="rgba(255,255,255,0.4)"
                        value={query}
                        onChangeText={setQuery}
                    />
                    {filtered.map((category) => (
                        <Pressable
                            key={category.category_id}
                            className={`rounded-lg p-3 ${category.category_id === value ? "bg-lighterBg" : ""}`}
                            onPress={() => {
                                onChange(category.category_id);
                                setOpen(false);
                                setQuery("");
                            }}
                        >
                            <Text className="text-white">{category.name}</Text>
                        </Pressable>
                    ))}
                </View>
            ) : null}
        </View>
    );
}
