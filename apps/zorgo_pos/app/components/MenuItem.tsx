import { memo, useCallback, useMemo } from "react";
import type { MenuItem as MenuItemType } from "@zorgo/universal";
import { Pressable, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { openItemCustomizationModal } from "./ModalMounter";
import { InventoryStore, MenuStore } from "@zorgo/universal";
import { VariantPriceLabel } from "./VariantPriceLabel";

/**
 * Fill parent `menuCell`; row flex is owned by Items.tsx wrappers.
 * ponytail: no `elevation` — each elevated tile costs a shadow pass and overdraw,
 * and 20-30 are on screen at once. The border carries the separation instead.
 */
const TILE_STYLE = {
	flex: 1,
	width: "100%" as const,
	minWidth: 0,
	alignSelf: "stretch" as const,
};

export interface MenuItemProps {
	menuItem?: MenuItemType;
	onPress?: () => void;
	placeholder?: boolean;
}

/**
 *
 * @param menuItem - The menu item to display.
 * @param onPress - AN OPTIONAL OVERRIDE for the function to call when the menu item is pressed.
 * @param placeholder - Whether the menu item is a placeholder.
 * @returns
 */
function MenuItem({ menuItem, onPress, placeholder }: MenuItemProps) {
	const handlePressIn = useCallback(() => {
		Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
	}, []);

	const handlePress = useCallback(() => {
		if (onPress) {
			onPress();
			return;
		}

		if (menuItem) {
			openItemCustomizationModal(menuItem);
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
				style={TILE_STYLE}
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
    // Subscribe only to THIS item's component names (a stable primitive), so a
    // single dot doesn't re-render whenever any unrelated component changes.
    const componentNames = MenuStore(
        useCallback(
            (s) =>
                (s.components || [])
                    .filter((c) => c.item_id === itemId)
                    .map((c) => c.name.toLowerCase())
                    .join("|"),
            [itemId],
        ),
    );

    // Derive the worst status inside the selector and return a primitive, so the
    // dot only re-renders when ITS status flips — not on every forecast tick.
    const worstStatus = InventoryStore(
        useCallback(
            (s): "yellow" | "red" | null => {
                if (!componentNames) return null;
                const wanted = new Set(componentNames.split("|"));
                let worst: "yellow" | "red" | null = null;
                for (const f of s.forecast) {
                    if (!wanted.has(f.name.toLowerCase())) continue;
                    if (f.status === "red") return "red";
                    if (f.status === "yellow") worst = "yellow";
                }
                return worst;
            },
            [componentNames],
        ),
    );

    if (!worstStatus) return null;

    const dotColor = worstStatus === "red" ? "bg-red-500" : "bg-amber-500";
    return <View className={`h-3 w-3 rounded-full ${dotColor}`} />;
}

export default memo(MenuItem);
