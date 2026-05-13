import { memo, useCallback, useMemo } from "react";
import type { MenuItem as MenuItemType } from "@zorgo/universal";
import { Pressable, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { InventoryStore, MenuStore } from "@zorgo/universal";
import type { ForecastItem } from "@zorgo/universal/store/InventoryStore";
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
                <View className="flex-row items-center gap-2">
                    <Text className="text-white text-xl flex-1" style={{ flexShrink: 1 }}>
                        {menuItem.name}
                    </Text>
                    <LowStockDot itemId={menuItem.base_item_id} />
                </View>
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

function LowStockDot({ itemId }: { itemId: number }) {
    const allComponents = MenuStore((s) => s.components);
    const forecast = InventoryStore((s) => s.forecast);

    const worstStatus = useMemo(() => {
        const itemComps = (allComponents || []).filter((c) => c.item_id === itemId);
        if (itemComps.length === 0 || forecast.length === 0) return null;

        const forecastByName = new Map<string, ForecastItem>();
        for (const f of forecast) forecastByName.set(f.name.toLowerCase(), f);

        let worst: "green" | "yellow" | "red" = "green";
        for (const comp of itemComps) {
            const f = forecastByName.get(comp.name.toLowerCase());
            if (!f) continue;
            if (f.status === "red") return "red";
            if (f.status === "yellow") worst = "yellow";
        }
        return worst === "green" ? null : worst;
    }, [allComponents, forecast, itemId]);

    if (!worstStatus) return null;

    const dotColor = worstStatus === "red" ? "bg-red-500" : "bg-amber-500";
    return <View className={`h-3 w-3 rounded-full ${dotColor}`} />;
}

export default memo(MenuItem);
