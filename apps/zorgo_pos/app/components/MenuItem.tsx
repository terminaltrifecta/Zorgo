import { memo, useCallback, useMemo } from "react";
import type { MenuItem as MenuItemType } from "@zorgo/universal";
import { Pressable, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { openVariantSelectionModal } from "./ModalMounter";
import { VariantPriceLabel } from "./VariantPriceLabel";

/** Fill parent `menuCell`; row flex is owned by Items.tsx wrappers. */
const TILE_SHELL = {
    flex: 1,
    width: "100%" as const,
    minWidth: 0,
    alignSelf: "stretch" as const,
};

const TILE_STYLE = { ...TILE_SHELL, elevation: 10 };
const PLACEHOLDER_TILE_STYLE = { ...TILE_SHELL, elevation: 10 };

export interface MenuItemProps {
    menuItem?: MenuItemType;
    onPress?: () => void;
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

    const handlePress = useCallback(() => {
        if (onPress) {
            onPress();
            return;
        }

        if (menuItem) {
            openVariantSelectionModal(menuItem.base_item_id);
        }
    }, [menuItem, onPress]);

    const { regularPriceCents, displayPriceCents } = useMemo(() => {
        
        if (!menuItem?.variants?.length) {
            return {
                regularPriceCents: null as number | null,
                displayPriceCents: null as number | null,
            };
        }
        const regular = Math.min(...menuItem.variants.map((v) => v.price));
        const effective = Math.min(
            ...menuItem.variants.map((v) => v.display_price ?? v.price),
        );
        
        return {
            regularPriceCents: regular,
            displayPriceCents: effective,
        };

    }, [menuItem?.variants]);

    if (placeholder) {
        return (
            <Pressable
                onPress={onPress}
                disabled
                className="bg-lighterBg rounded-xl p-8 border-2 border-faintWhite opacity-0"
                style={PLACEHOLDER_TILE_STYLE}
            />
        );
    }

    if (!menuItem) return null;

    return (
        <AnimatedButton
            onPress={handlePress}
            onPressIn={handlePressIn}
            className="flex-1 bg-lighterBg rounded-xl p-8 border-2 border-faintWhite"
            style={TILE_STYLE}
        >
            <View style={{ flex: 1, minWidth: 0, justifyContent: "center" }}>
                <Text className="text-white text-xl" style={{ flexShrink: 1 }}>
                    {menuItem.name}
                </Text>
                {regularPriceCents != null ? (
                    <VariantPriceLabel
                        priceCents={regularPriceCents}
                        displayPriceCents={displayPriceCents}
                        tone="darkBg"
                        size="lg"
                    />
                ) : null}
            </View>
        </AnimatedButton>
    );
}

export default memo(MenuItem);
