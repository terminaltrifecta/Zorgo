import "../../../../global.css";
import { Text, View, Pressable, FlatList } from "react-native";
import { memo, useCallback, useMemo } from "react";
import { MenuStore, RuleSelection } from "@zorgo/universal";
import { CartStore, OrderItem } from "@zorgo/universal";
import { openEditItemModal } from "../../../components/ModalMounter";
import { Cart as CartIcon } from "iconoir-react-native";

const CartItem = memo(function CartItem({
    item,
    onPress,
}: {
    item: OrderItem;
    onPress: () => void;
}) {
    const removedDefaults = useMemo(
        () =>
            item.components?.filter((c) => c.quantity_servings <= 0) ?? [],
        [item.components],
    );

    const selections: Record<string, RuleSelection[]> = {};
    for (const selection of item.selections ?? []) {
        if (selections[selection.group_name ?? ""]) {
            selections[selection.group_name ?? ""].push(selection);
        } else {
            selections[selection.group_name ?? ""] = [selection];
        }
    }

    return (
        <Pressable className="flex-row gap-2 pt-8" onPress={onPress}>
            <Text className="text-xl text-white font-semibold">
                {item.quantity} x
            </Text>
            <View className="flex-1 gap-2">
                <View className="flex-row items-center justify-between">
                    <Text className="text-xl text-white font-semibold">
                        {item.name}
                    </Text>
                    <Text className="text-lg text-white font-semibold opacity-75">
                        ${((item.quantity * item.price) / 100).toFixed(2)}
                    </Text>
                </View>
                {Object.entries(selections).map(([groupName, sel]) => (
                    <View key={groupName}>
                        <Text className="text-white opacity-75 text-lg">
                            <Text className="opacity-50">
                                {groupName}
                                {": "}
                            </Text>
                            <Text className="opacity-75">
                                {sel
                                    .flatMap(
                                        (ruleSelection) =>
                                            ruleSelection.selections ?? [],
                                    )
                                    .map((s) =>
                                        s.quantity > 1
                                            ? `${s.quantity}x ${s.name}`
                                            : s.name,
                                    )
                                    .join(", ")}
                            </Text>
                        </Text>
                    </View>
                ))}
                {removedDefaults.length > 0 ? (
                    <Text className="text-white opacity-75 text-lg">
                        <Text className="opacity-50">Removed: </Text>
                        <Text className="opacity-75 line-through">
                            {removedDefaults.map((c) => c.name).join(", ")}
                        </Text>
                    </Text>
                ) : null}
                {item.comments && (
                    <Text className="text-white opacity-50 italic text-lg">
                        {item.comments}
                    </Text>
                )}
            </View>
        </Pressable>
    );
});

export default function Cart() {
    const cartItems = CartStore((state) => state.workingOrder.items);
    const editSession = CartStore((state) => state.editSession);
    const items = MenuStore((state) => state.items);
    const variantLookup = useMemo(() => {
        const lookup = new Map<
            number,
            { baseItemId: number; variant: any }
        >();

        for (const baseItem of items as any[]) {
            for (const variant of baseItem?.variants ?? []) {
                lookup.set(variant.item_id, {
                    baseItemId: baseItem.base_item_id,
                    variant,
                });
            }
        }

        return lookup;
    }, [items]);

    const renderItem = useCallback(
        ({ item, index }: { item: OrderItem; index: number }) => (
            <CartItem
                item={item}
                onPress={() => {
                    const resolved = variantLookup.get(item.item_id);
                    if (resolved?.baseItemId && resolved.variant) {
                        openEditItemModal(
                            resolved.variant,
                            resolved.baseItemId,
                            item,
                            index,
                        );
                        return;
                    }
                    console.warn(
                        "[POS] Could not resolve variant/baseItemId for cart item",
                        { item_id: item.item_id },
                    );
                }}
            />
        ),
        [variantLookup],
    );

    return (
        <View className="flex-1">
            {editSession ? (
                <View className="mb-6 rounded-2xl border-2 border-[rgba(255,255,255,0.16)] bg-[rgba(255,255,255,0.04)] p-4">
                    <Text className="text-xs font-semibold uppercase tracking-[1px] text-[rgba(255,255,255,0.55)]">
                        Modified Order
                    </Text>
                    <Text className="mt-1 text-2xl font-bold text-white">
                        Editing Order #{editSession.sourceOrderId}
                    </Text>
                    <Text className="mt-2 text-base text-[rgba(255,255,255,0.7)]">
                        Changes here will update the existing order instead of creating a new one.
                    </Text>
                </View>
            ) : null}
            {cartItems.length === 0 ? (
                <View className="flex-1 items-center justify-center opacity-50 gap-2">
                    <CartIcon
                        width={24}
                        height={24}
                        color="white"
                        strokeWidth={2}
                    />
                    <Text className="text-white text-xl w-1/2 text-center">
                        Start adding items to your order.
                    </Text>
                </View>
            ) : (
                <FlatList
                    className="flex-1"
                    data={cartItems}
                    keyExtractor={(item, index) =>
                        String(item.order_item_id ?? `${item.item_id}-${index}`)
                    }
                    initialNumToRender={10}
                    maxToRenderPerBatch={8}
                    windowSize={5}
                    removeClippedSubviews
                    renderItem={renderItem}
                />
            )}
        </View>
    );
}
