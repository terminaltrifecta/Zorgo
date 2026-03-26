import type { MenuItem as MenuItemType } from "@zorgo/universal";
import { Pressable, Text, View } from "react-native";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";

export interface MenuItemProps {
    menuItem?: MenuItemType;
    onPress: () => void;
    placeholder?: boolean;
}

export default function MenuItem({
    menuItem,
    onPress,
    placeholder,
}: MenuItemProps) {
    if (placeholder) {
        return (
            <Pressable
                onPress={onPress}
                disabled
                className="flex-1 bg-lighterBg rounded-xl p-8 border-2 border-faintWhite opacity-0"
                style={{ elevation: 10 }}
            />
        );
    }

    if (!menuItem) return null;

    const displayPriceCents =
        menuItem.variants?.length > 0
            ? Math.min(...menuItem.variants.map((v) => v.price))
            : null;
    return (
        <AnimatedButton
            onPress={onPress}
            className="flex-1 bg-lighterBg rounded-xl p-8 border-2 border-faintWhite"
            style={{ elevation: 10, flex: 1 }}
        >
            <Text className="text-white text-xl">{menuItem.name}</Text>
            {displayPriceCents != null ? (
                <Text className="text-white text-xl opacity-50">
                    ${(displayPriceCents / 100).toFixed(2)}
                </Text>
            ) : null}
        </AnimatedButton>
    );
}
