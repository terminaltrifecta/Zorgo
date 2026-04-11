import { useMemo } from "react";
import type { MenuItem as MenuItemType } from "@zorgo/universal";
import { Pressable, Text, View } from "react-native";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { InventoryStore, MenuStore } from "@zorgo/universal";
import type { ForecastItem } from "@zorgo/universal/store/InventoryStore";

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
                className="bg-lighterBg rounded-xl p-8 border-2 border-faintWhite opacity-0"
                style={[TILE_SHELL, { elevation: 10 }]}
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
            style={[TILE_SHELL, { elevation: 10 }]}
        >
            <View className="flex-row items-center gap-2">
                <Text className="text-white text-xl flex-1">{menuItem.name}</Text>
                <LowStockDot itemId={menuItem.base_item_id} />
            </View>
            {displayPriceCents != null ? (
                <Text className="text-white text-xl opacity-50">
                    ${(displayPriceCents / 100).toFixed(2)}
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
