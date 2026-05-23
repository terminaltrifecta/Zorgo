import "../../../../global.css";
import { Text, View, FlatList } from "react-native";
import { useCallback, useMemo } from "react";
import { CartStore, MenuStore, OrderItem, Promotion } from "@zorgo/universal";
import { calculatePromoDiscount } from "@zorgo/universal/utils/priceUtils";
import { openEditItemModal, openPromoCatalogModal } from "../../../components/ModalMounter";
import { Cart as CartIcon, NavArrowRight } from "iconoir-react-native";
import { ItemRow } from "./ItemRow";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";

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

		{/* Promo + discount group */}
		{cartItems.length > 0 ? (
			<View className="mt-2 pt-3 border-t border-faintWhite">
				<PromoIndicatorButton
					selectedPromotion={selectedPromotion}
					promoDiscount={promoDiscount}
					totalItemDiscount={totalItemDiscount}
					hasActiveItemPromos={totalItemDiscount > 0 && !selectedPromotion}
				/>
			</View>
		) : null}
		</View>
	);
}

function PromoIndicatorButton({
	selectedPromotion,
	promoDiscount,
	totalItemDiscount,
	hasActiveItemPromos,
}: {
	selectedPromotion: Promotion | undefined;
	promoDiscount: number;
	totalItemDiscount: number;
	hasActiveItemPromos: boolean;
}) {
	const handlePress = () => {
		openPromoCatalogModal({
			currentPromoId: selectedPromotion?.id,
			hasActiveItemPromos,
			onSelect: (promo) => {
				CartStore.getState().overrideOrderPromotion(promo);
			},
		});
	};

	let leftText: string;
	let leftClassName: string;
	let rightText: string | null = null;
	let rightClassName: string = "";

	if (selectedPromotion) {
		leftText = selectedPromotion.name;
		leftClassName = "text-white text-sm font-semibold";
		if (promoDiscount > 0) {
			rightText = `−$${(promoDiscount / 100).toFixed(2)}`;
			rightClassName = "text-primary text-sm font-semibold";
		}
	} else if (hasActiveItemPromos) {
		leftText = "Item discounts";
		leftClassName = "text-white text-sm font-semibold";
		rightText = `−$${(totalItemDiscount / 100).toFixed(2)}`;
		rightClassName = "text-primary text-sm font-semibold";
	} else {
		leftText = "Promotion";
		leftClassName = "text-xs font-semibold uppercase tracking-widest text-white/30";
		rightText = "Add";
		rightClassName = "text-white/25 text-sm";
	}

	return (
		<AnimatedButton
			className="flex-row items-center justify-between px-1 py-0.5"
			onPress={handlePress}
		>
			<Text className={leftClassName}>{leftText}</Text>
			{rightText ? (
				<View className="flex-row items-center gap-1">
					<Text className={rightClassName}>{rightText}</Text>
					{!selectedPromotion && !hasActiveItemPromos && (
						<NavArrowRight width={11} height={11} color="rgba(255,255,255,0.2)" strokeWidth={2} />
					)}
				</View>
			) : null}
		</AnimatedButton>
	);
}
