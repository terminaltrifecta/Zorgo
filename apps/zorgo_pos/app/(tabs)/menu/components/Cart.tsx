import "../../../../global.css";
import { Text, View, Pressable, FlatList } from "react-native";
import { useMemo } from "react";
import { MenuStore, RuleSelection } from "@zorgo/universal";
import { CartStore, OrderItem } from "@zorgo/universal";
import { openEditItemModal } from "../../../components/ModalMounter";
import { Cart as CartIcon } from "iconoir-react-native";

const CartItem = ({
    item,
    onPress,
}: {
    item: OrderItem;
    onPress: () => void;
}) => {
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
};

export default function Cart() {
    const cart = CartStore((state) => state.workingOrder);
    const items = MenuStore((state) => state.items);

    return (
        <View className="flex-1">
            {cart.items.length === 0 ? (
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
                    data={cart.items}
                    renderItem={({ item, index }) => (
                        <CartItem
                            item={item}
                            onPress={() => {
                                const base = (items as any[]).find((m) =>
                                    (m?.variants ?? []).some(
                                        (v: any) => v?.item_id === item.item_id,
                                    ),
                                );
                                const variant = (base?.variants ?? []).find(
                                    (v: any) => v?.item_id === item.item_id,
                                );

                                if (base?.base_item_id && variant) {
                                    openEditItemModal(
                                        variant,
                                        base.base_item_id,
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
                    )}
                />
            )}
        </View>
    );
}
