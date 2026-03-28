import "../../../../global.css";
import { Text, View, Pressable, FlatList } from "react-native";
import { MenuStore, RuleSelection } from "@zorgo/universal";
import { CartStore, OrderItem } from "@zorgo/universal";
import { openEditItemModal } from "../../../components/ModalMounter";
import { Cart as CartIcon } from "iconoir-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
    calculateOrderTotal,
    calculateItemPrice,
    getPromoDiscount,
    getAutomaticPromoTeasersForLocation,
    getPromotionDescription,
} from "@zorgo/universal";

const CartItem = ({
    item,
    onPress,
}: {
    item: OrderItem;
    onPress: () => void;
}) => {
    const selections: Record<string, RuleSelection[]> = {};
    for (const selection of item.selections ?? []) {
        if (selections[selection.group_name ?? ""]) {
            selections[selection.group_name ?? ""].push(selection);
        } else {
            selections[selection.group_name ?? ""] = [selection];
        }
    }

    const lineCents = calculateItemPrice(item);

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
                        ${(lineCents / 100).toFixed(2)}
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
                {item.comments && (
                    <Text className="text-white opacity-50 italic text-lg">
                        {item.comments}
                    </Text>
                )}
            </View>
        </Pressable>
    );
};

function CartTotalsFooter({
    subtotalCents,
    discountCents,
    promoName,
}: {
    subtotalCents: number;
    discountCents: number;
    promoName?: string;
}) {
    const afterDiscount = Math.max(0, subtotalCents - discountCents);
    return (
        <View className="mt-6 pt-4 border-t border-faintWhite gap-2">
            <View className="flex-row justify-between">
                <Text className="text-lg text-white opacity-75">Subtotal</Text>
                <Text className="text-lg text-white opacity-75">
                    ${(subtotalCents / 100).toFixed(2)}
                </Text>
            </View>
            {discountCents > 0 && (
                <View className="flex-row justify-between">
                    <View className="flex-1 mr-2">
                        <Text className="text-lg text-green-400">Discount</Text>
                        {promoName ? (
                            <Text
                                className="text-sm text-white opacity-50"
                                numberOfLines={2}
                            >
                                {promoName}
                            </Text>
                        ) : null}
                    </View>
                    <Text className="text-lg text-green-400 font-semibold">
                        −${(discountCents / 100).toFixed(2)}
                    </Text>
                </View>
            )}
            <View className="flex-row justify-between pt-1">
                <Text className="text-xl text-white font-semibold">
                    Pre-tax total
                </Text>
                <Text className="text-xl text-white font-semibold">
                    ${(afterDiscount / 100).toFixed(2)}
                </Text>
            </View>
        </View>
    );
}

export default function Cart() {
    const cart = CartStore((state) => state.workingOrder);
    const items = MenuStore((state) => state.items);

    const subtotalCents = useMemo(
        () => calculateOrderTotal(cart),
        [cart.items, cart.location_id, cart.promo_code],
    );

    const [promoDiscount, setPromoDiscount] = useState({
        discount: 0,
        name: undefined as string | undefined,
    });
    const [emptyPromoHints, setEmptyPromoHints] = useState<{
        lines: string[];
    } | null>(null);

    const cartDepsKey = useMemo(
        () =>
            JSON.stringify({
                loc: cart.location_id,
                code: cart.promo_code ?? null,
                items: cart.items.map((i) => ({
                    id: i.item_id,
                    q: i.quantity,
                    p: i.price,
                })),
            }),
        [cart.items, cart.location_id, cart.promo_code],
    );

    useEffect(() => {
        if (cart.items.length === 0 || !cart.location_id) {
            setPromoDiscount({ discount: 0, name: undefined });
            return;
        }
        let cancelled = false;
        getPromoDiscount(subtotalCents, cart).then((r) => {
            if (cancelled) return;
            setPromoDiscount({
                discount: r.discount,
                name: r.promo?.name,
            });
        });
        return () => {
            cancelled = true;
        };
    }, [cartDepsKey, subtotalCents]);

    useEffect(() => {
        if (cart.items.length > 0 || !cart.location_id) {
            setEmptyPromoHints(null);
            return;
        }
        let cancelled = false;
        getAutomaticPromoTeasersForLocation(cart.location_id).then((promos) => {
            if (cancelled || !promos.length) {
                if (!cancelled) setEmptyPromoHints(null);
                return;
            }
            const lines = promos.map(
                (p) => `${p.name}: ${getPromotionDescription(p)}`,
            );
            setEmptyPromoHints({ lines });
        });
        return () => {
            cancelled = true;
        };
    }, [cart.items.length, cart.location_id]);

    const renderFooter = useCallback(() => {
        if (cart.items.length === 0) return null;
        return (
            <CartTotalsFooter
                subtotalCents={subtotalCents}
                discountCents={promoDiscount.discount}
                promoName={promoDiscount.name}
            />
        );
    }, [
        cart.items.length,
        subtotalCents,
        promoDiscount.discount,
        promoDiscount.name,
    ]);

    return (
        <View className="flex-1">
            {cart.items.length === 0 ? (
                <View className="flex-1 items-center justify-center opacity-50 gap-2 px-2">
                    <CartIcon
                        width={24}
                        height={24}
                        color="white"
                        strokeWidth={2}
                    />
                    <Text className="text-white text-xl w-1/2 text-center">
                        Start adding items to your order.
                    </Text>
                    {emptyPromoHints?.lines?.length ? (
                        <View className="mt-4 w-full max-w-sm gap-2 opacity-90">
                            <Text className="text-green-400 text-base font-semibold text-center">
                                Active offers at this location
                            </Text>
                            {emptyPromoHints.lines.map((line, i) => (
                                <Text
                                    key={i}
                                    className="text-white text-sm text-center"
                                >
                                    {line}
                                </Text>
                            ))}
                        </View>
                    ) : null}
                </View>
            ) : (
                <FlatList
                    className="flex-1"
                    data={cart.items}
                    ListFooterComponent={renderFooter}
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
