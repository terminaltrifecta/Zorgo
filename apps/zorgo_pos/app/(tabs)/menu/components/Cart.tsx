import "../../../../global.css";
import { Text, View, FlatList } from "react-native";
import { router, type Href } from "expo-router";
import { useMemo } from "react";
import { twMerge } from "tailwind-merge";
import {
	CartStore,
	MenuStore,
	OrderItem,
	type Customer,
} from "@zorgo/universal";
import { resolveCartDiscount } from "@zorgo/universal/utils/priceUtils";
import { getMenuItemByVariantId } from "@zorgo/universal/utils/menuUtils";
import {
	openEditItemModal,
	openPromoCatalogModal,
} from "../../../components/ModalMounter";
import { Cart as CartIcon, NavArrowRight, User } from "iconoir-react-native";
import { ItemRow } from "./ItemRow";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";

export default function Cart() {
	const cartItems = CartStore((state) => state.workingOrder.items);
	const editStatus = CartStore((state) => state.status);
	const editingOrderId = CartStore((state) => state.workingOrder.order_id);
	const selectedPromotion = CartStore((state) => state.selectedPromotion);
	const cartLocationId = CartStore((state) => state.workingOrder.location_id);
	const customer = CartStore((state) => state.workingOrder.customer);

	const promoDisplay = useMemo(
		() =>
			resolveCartDiscount(
				{ items: cartItems, location_id: cartLocationId, method_id: 3 } as any,
				selectedPromotion,
			),
		[selectedPromotion, cartItems, cartLocationId],
	);

	const renderItem = ({ item, index }: { item: OrderItem; index: number }) => (
		<ItemRow
			item={item}
			onRemove={() => CartStore.getState().removeItem(index)}
			onQuantityChange={(quantity) =>
				CartStore.getState().updateItem({ ...item, quantity }, index)
			}
			onPress={() => {
				const resolved = getMenuItemByVariantId(
					MenuStore.getState().items,
					item.item_id,
				);
				if (resolved) {
					openEditItemModal(resolved, item, index);
					return;
				}
				console.warn("[POS] Could not resolve menuItem for cart item", {
					item_id: item.item_id,
				});
			}}
		/>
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

			<View className="mt-2 pt-3 border-t border-faintWhite">
				<CustomerIndicatorButton customer={customer} />
				{cartItems.length > 0 ? (
					<PromoIndicatorButton
						name={promoDisplay.name}
						discount={promoDisplay.discount}
					/>
				) : null}
			</View>
		</View>
	);
}
function CustomerIndicatorButton({ customer }: { customer?: Customer }) {
	const displayName =
		customer?.customer_id && customer.customer_id !== 0
			? `${customer.first_name ?? ""} ${customer.last_name ?? ""}`.trim()
			: "Guest";

	return (
		<AnimatedButton
			className="flex-row items-center justify-between px-1 py-0.5"
			onPress={() => router.push("/customer-catalog?mode=mid-order" as Href)}>
			<View className="flex-row items-center gap-2">
				<User
					width={14}
					height={14}
					color="rgba(255,255,255,0.5)"
					strokeWidth={2}
				/>
				<Text className="text-sm font-semibold text-white">{displayName}</Text>
			</View>
			<NavArrowRight
				width={14}
				height={14}
				color="rgba(255,255,255,0.3)"
				strokeWidth={2}
			/>
		</AnimatedButton>
	);
}

function PromoIndicatorButton({
	name,
	discount,
}: {
	name?: string;
	discount: number;
}) {
	const active = !!name;
	const hasDiscount = discount > 0;

	const handlePress = () => {
		openPromoCatalogModal({
			currentPromoId: CartStore.getState().selectedPromotion?.id,
			hasActiveItemPromos: active && !CartStore.getState().selectedPromotion,
			onSelect: (promo) => {
				CartStore.getState().overrideOrderPromotion(promo);
			},
		});
	};

	return (
		<AnimatedButton
			className="flex-row items-center justify-between px-1 py-0.5"
			onPress={handlePress}>
			<Text
				className={twMerge(
					"text-sm font-semibold text-white",
					!active && "text-xs uppercase tracking-widest text-white/30",
				)}>
				{active ? name : "Promotion"}
			</Text>
			<View className="flex-row items-center gap-1">
				<Text
					className={twMerge(
						"text-sm",
						hasDiscount ? "font-semibold text-primary" : "text-white/25",
					)}>
					{hasDiscount ? `−$${(discount / 100).toFixed(2)}` : "Add"}
				</Text>
				{!active && (
					<NavArrowRight
						width={11}
						height={11}
						color="rgba(255,255,255,0.2)"
						strokeWidth={2}
					/>
				)}
			</View>
		</AnimatedButton>
	);
}
