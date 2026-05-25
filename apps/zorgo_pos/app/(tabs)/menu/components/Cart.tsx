import "../../../../global.css";
import { Text, View, FlatList } from "react-native";
import { useCallback, useMemo } from "react";
import { CartStore, MenuStore, OrderItem } from "@zorgo/universal";
import { calculatePromoDiscount } from "@zorgo/universal/utils/priceUtils";
import { openEditItemModal } from "../../../components/ModalMounter";
import { Cart as CartIcon } from "iconoir-react-native";
import { ItemRow } from "./ItemRow";

export default function Cart() {
	const cartItems = CartStore((state) => state.workingOrder.items);
	const editStatus = CartStore((state) => state.status);
	const editingOrderId = CartStore((state) => state.workingOrder.order_id);
	const items = MenuStore((state) => state.items);
	const selectedPromotion = CartStore((state) => state.selectedPromotion);
	const cartLocationId = CartStore((state) => state.workingOrder.location_id);

	const totalItemDiscount = useMemo(() =>
		cartItems.reduce((sum, item) => sum + (item.discount_amount ?? 0), 0),
	[cartItems]);

	const promoDiscount = useMemo(() => {
		if (!selectedPromotion || !cartItems.length || !cartLocationId) return 0;
		try {
			return calculatePromoDiscount(
				selectedPromotion,
				{ items: cartItems, location_id: cartLocationId, method_id: 3 } as any,
				new Date(),
			);
		} catch {
			return 0;
		}
	}, [selectedPromotion, cartItems, cartLocationId]);

	const variantLookup = useMemo(() => {
		const lookup = new Map<number, { baseItemId: number; variant: any }>();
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
			<ItemRow
				item={item}
				onRemove={() => CartStore.getState().removeItem(index)}
				onQuantityChange={(quantity) =>
					CartStore.getState().updateItem({ ...item, quantity }, index)
				}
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
		<View className="h-full">
			<View className="flex-1">
				{editStatus === "editing" ? (
					<View className="mb-6 rounded-2xl border-2 border-[rgba(255,255,255,0.16)] bg-[rgba(255,255,255,0.04)] p-4">
						<Text className="text-xs font-semibold uppercase tracking-[1px] text-[rgba(255,255,255,0.55)]">
							Modified Order
						</Text>
						<Text className="mt-1 text-2xl font-bold text-white">
							Editing Order #{editingOrderId}
						</Text>
						<Text className="mt-2 text-base text-[rgba(255,255,255,0.7)]">
							Changes here will update the existing order instead of creating a
							new one.
						</Text>
					</View>
				) : null}

				{cartItems.length === 0 ? (
					<View className="flex-1 items-center justify-center opacity-50 gap-2">
						<CartIcon width={24} height={24} color="white" strokeWidth={2} />
						<Text className="text-white text-xl w-1/2 text-center">
							Start adding items to your order.
						</Text>
					</View>
				) : (
					<FlatList
						style={{ flex: 1 }}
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

			{/* render at the bottom of the cart view */}
			{totalItemDiscount > 0 && (
				<View className="flex-row justify-between items-center mt-2 pt-3 border-t border-faintWhite">
					<Text className="text-white/70 text-sm font-medium">Item discounts:</Text>
					<Text className="text-primaryText text-sm font-semibold">
						−${(totalItemDiscount / 100).toFixed(2)}
					</Text>
				</View>
			)}
			{promoDiscount > 0 && selectedPromotion ? (
				<View className="flex-row justify-between items-center mt-2 pt-3 border-t border-faintWhite">
					<Text className="text-white/70 text-sm font-medium">
						Promotion discount:
					</Text>
					<Text className="text-primaryText text-sm font-semibold">
						−${(promoDiscount / 100).toFixed(2)}
					</Text>
				</View>
			) : null}
		</View>
	);
}
