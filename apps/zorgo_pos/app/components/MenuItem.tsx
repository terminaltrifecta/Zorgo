import { memo, useCallback } from "react";
import type { MenuItem as MenuItemType } from "@zorgo/universal";
import { Pressable, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";

/** Fill parent `menuCell`; row flex is owned by Items.tsx wrappers. */
const TILE_SHELL = {
    flex: 1,
    width: "100%" as const,
    minWidth: 0,
    alignSelf: "stretch" as const,
};

export interface MenuItemProps {
    menuItem?: MenuItemType;
    onPress: () => void;
    placeholder?: boolean;
}

function MenuItem({
    menuItem,
    onPress,
    placeholder,
}: MenuItemProps) {
    const handlePressIn = useCallback(() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }, []);

    if (placeholder) {
        return (
            <Pressable
                onPress={onPress}
                disabled
                className="bg-lighterBg rounded-xl p-8 border-2 border-faintWhite opacity-0"
                style={{ ...TILE_SHELL, elevation: 10 }}
            />
        );
    }

    if (!menuItem) return null;

    const displayPriceCents =
        menuItem.variants?.length > 0
            ? Math.min(
                    ...menuItem.variants.map((v) => v.display_price ?? v.price),
                )
            : null;
    return (
        <AnimatedButton
            onPress={onPress}
            onPressIn={handlePressIn}
            className="flex-1 bg-lighterBg rounded-xl p-8 border-2 border-faintWhite"
            style={{ ...TILE_SHELL, elevation: 10 }}
        >
            <View style={{ flex: 1, minWidth: 0, justifyContent: "center" }}>
                <Text className="text-white text-xl" style={{ flexShrink: 1 }}>
                    {menuItem.name}
                </Text>
                {displayPriceCents != null ? (
                    <Text className="text-white text-xl opacity-50">
                        ${(displayPriceCents / 100).toFixed(2)}
                    </Text>
                ) : null}
            </View>
        </AnimatedButton>
    );
}

export default memo(MenuItem);
