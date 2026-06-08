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
import {
	Cart as CartIcon,
	NavArrowRight,
	Star,
	User,
} from "iconoir-react-native";
import { ItemRow } from "./ItemRow";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import useBrandingStore from "@zorgo/universal/store/BrandingStore";

export default function Cart() {
	const cartItems = CartStore((state) => state.workingOrder.items);
	const editStatus = CartStore((state) => state.status);
	const editingOrderId = CartStore((state) => state.workingOrder.order_id);
	const selectedPromotion = CartStore((state) => state.selectedPromotion);
	const cartLocationId = CartStore((state) => state.workingOrder.location_id);
	const customer = CartStore((state) => state.workingOrder.customer);

	const branding = useBrandingStore((state) => state.branding);
	const primaryColor = branding.primary_color;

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

			<View className="mt-2 flex-col gap-1.5">
				<CustomerIndicatorButton
					primaryColor={primaryColor}
					customer={customer}
				/>
				<PromoIndicatorButton
					primaryColor={primaryColor}
					name={promoDisplay.name}
					discount={promoDisplay.discount}
				/>
			</View>
		</View>
	);
}
function CustomerIndicatorButton({
	customer,
	primaryColor,
}: {
	customer?: Customer;
	primaryColor: string;
}) {
	const name = customer?.last_name
		? `${customer.first_name} ${customer.last_name}`
		: (customer?.first_name ?? "");
	const isAnon = customer?.customer_id === 0;
	const active = !!(name && !isAnon);
	const displayName = active ? name : "Add customer";

	return (
		<AnimatedButton
			className="flex-row items-center justify-between px-3 py-2.5 rounded-xl border border-faintWhite bg-white/[0.06]"
			onPress={() => router.push("/customer-catalog?mode=mid-order" as Href)}>
			<View className="flex-row items-center gap-2">
				<User
					width={15}
					height={15}
					color={active ? primaryColor : "rgba(255,255,255,0.3)"}
					strokeWidth={2}
				/>
				<Text
					className={twMerge(
						"text-sm font-semibold",
						active ? "text-white font-bold" : "text-white/40",
					)}>
					{displayName}
				</Text>
			</View>
			<NavArrowRight
				width={12}
				height={12}
				color="rgba(255,255,255,0.2)"
				strokeWidth={2}
			/>
		</AnimatedButton>
	);
}

function PromoIndicatorButton({
	name,
	discount,
	primaryColor,
}: {
	name?: string;
	discount: number;
	primaryColor: string;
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
			className="flex-row items-center justify-between px-3 py-2.5 rounded-xl border border-faintWhite bg-white/[0.06]"
			onPress={handlePress}>
			<View className="flex-row items-center gap-2">
				<Star
					width={15}
					height={15}
					color={active ? primaryColor : "rgba(255,255,255,0.3)"}
					strokeWidth={2}
				/>
				<Text
					className={twMerge(
						"text-sm font-semibold",
						active ? "text-white font-bold" : "text-white/40",
					)}>
					{active ? name : "Add promotion"}
				</Text>
			</View>
			{hasDiscount ? (
				<Text className="text-sm font-semibold text-primary">
					{`−$${(discount / 100).toFixed(2)}`}
				</Text>
			) : (
				<NavArrowRight
					width={12}
					height={12}
					color="rgba(255,255,255,0.2)"
					strokeWidth={2}
				/>
			)}
		</AnimatedButton>
	);
}
