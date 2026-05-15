import {
	View,
	Text,
	ScrollView,
	type ViewStyle,
	Pressable,
} from "react-native";
import {
	aggergateCharges,
	calculateOrderTotal,
	CartStore,
	Charge,
	Order,
	OrderItem,
	OrderStore,
} from "@zorgo";
import { formatPrice } from "@zorgo/universal/utils/receiptUtils";
import { format, addMinutes, isToday } from "date-fns";
import { isOrderPaid } from "../hooks/useOrderSections";
import { twMerge } from "tailwind-merge";
import { Href, router } from "expo-router";
import OrderInfoModal from "./modals/OrderInfoModal";
import {
	CreditCard,
	Check,
	MoreVert,
} from "iconoir-react-native";
import { memo, useState } from "react";
import { getRemovedComponents } from "@zorgo/universal/utils/orderUtils";

function OrderSummaryItem({
	orderId,
	item,
}: {
	orderId: number;
	item: OrderItem;
}) {
	const removedComponents = getRemovedComponents(item);

	return (
		<View className="flex-row mb-2 ">
			<View className="flex-1">
				<Text className="text-xl font-bold b text-white">
					{item.quantity} x
				</Text>
			</View>

			<View className="flex-[4]">
				<Text className="text-xl font-semibold text-white">{item.name}</Text>

				<View>
					{/* selections */}
					{item.selections?.map((ruleSelection, ruleSelectionIndex) => {
						const ruleString = ruleSelection.selections
							.map((s) => s.name)
							.join(", ");
						return (
							<View key={ruleSelectionIndex}>
								<View className="flex-row justify-between">
									<Text className="text-xl font-semibold text-white opacity-75">
										{ruleSelection.group_name}:{" "}
									</Text>
									<Text className="text-xl font-semibold text-white opacity-50">
										{ruleString}
									</Text>
								</View>
							</View>
						);
					})}

					{/* removed components */}
					{removedComponents.length > 0 && (
						<View>
							<Text className="text-xl font-semibold text-white opacity-75">
								Removed Ingredients:{" "}
							</Text>
							<Text className="text-xl font-semibold text-white opacity-50">
								{removedComponents.map((c) => c.name).join(", ")}
							</Text>
						</View>
					)}

					{item.comments ? (
						<Text className="text-xl italic font-semibold text-white opacity-50">
							{item.comments}
						</Text>
					) : null}
				</View>
			</View>
		</View>
	);
}

function OrderSummaryChargeBreakdown({ order }: { order: Order }) {
	const amountPaid = order.charges.reduce(
		(acc, charge) => acc + (charge.total || 0),
		0,
	);

	const subtotal = order.subtotal ?? calculateOrderTotal(order);
	const hasDiscount = order.discount && order.discount > 0;
	const remaining = order.total! - amountPaid;

	const partiallyPaid = order.order_status === 7;

	const tips = order.charges.reduce(
		(acc, charge) => acc + (charge.tip || 0),
		0,
	);

	return (
		<View className="mt-4 border-t-2 border-[rgba(255,255,255,0.1)] pt-3 gap-1.5">
			{/* subtotal */}
			<View className="flex-row justify-between opacity-75">
				<Text className="text-xl font-bold text-white">Subtotal</Text>
				<View className="flex flex-row gap-2">
					{hasDiscount && (
						<Text className="text-xl font-bold text-white">
							{formatPrice(subtotal - order.discount!)}
						</Text>
					)}
					<Text
						className={twMerge(
							"text-xl font-bold text-white",
							hasDiscount && "opacity-50 line-through",
						)}>
						{formatPrice(subtotal)}
					</Text>
				</View>
			</View>

			{/* tip */}
			{tips > 0 && (
				<View className="flex-row justify-between opacity-75">
					<Text className="text-xl font-bold text-white">Tip</Text>
					<Text className="text-xl font-bold text-white">
						{formatPrice(tips)}
					</Text>
				</View>
			)}

			{/* total */}
			{!partiallyPaid && (
				<View className={twMerge("flex-row justify-between")}>
					<Text className="text-xl font-bold text-white">Total</Text>
					<Text className="text-xl font-bold text-white">
						{formatPrice(order.total || 0)}
					</Text>
				</View>
			)}

			{/* remaining */}
			{partiallyPaid && (
				<View className="flex-row justify-between">
					<Text className="text-xl font-bold text-white">Remaining</Text>
					<Text className="text-xl font-bold text-white">
						{formatPrice(remaining)}
					</Text>
				</View>
			)}
		</View>
	);
}

function OrderSummaryHeader({
	order,
	orderInfoModalOpen,
	setOrderInfoModalOpen,
}: {
	order: Order;
	orderInfoModalOpen: boolean;
	setOrderInfoModalOpen: (open: boolean) => void;
}) {
	const isHistorical = !isToday(new Date(order.time_placed));
	const isPartiallyPaid = order.order_status === 7;
	const isPaid = order.order_status === 2 || order.order_status === 6;
	const isUnpaid = !isPaid && !isHistorical;

	return (
		<Pressable onPress={() => setOrderInfoModalOpen(true)}>
			<View className="flex-row justify-between items-center ">
				<View className="flex-1">
					<Text className="text-2xl font-semibold text-white capitalize">
						{order.customer.first_name + " " + order.customer.last_name}
					</Text>

					<Text className="text-white text-xl opacity-75">
						#{order.order_id} {order.type_id === 1 ? "Dine In" : "To Go"}
					</Text>

					{isUnpaid && !isHistorical && (
						<Text className="text-white text-xl opacity-75">
							Due at {format(addMinutes(order.time_placed, 20), "h:mm a")}
						</Text>
					)}

					{(isPaid || isHistorical) && (
						<Text className="text-white text-xl opacity-75 text-wrap">
							{isHistorical && isUnpaid ? "Placed " : "Ordered "}
							{format(new Date(order.time_placed), "MM/d/yy h:mm a")}
						</Text>
					)}
				</View>

				<MoreVert width={24} height={24} strokeWidth={2} color="white" />
			</View>
		</Pressable>
	);
}

function OrderFooter({ order }: { order: Order }) {
	const isUnpaid = !isOrderPaid(order);
	const completeOrder = OrderStore((state) => state.completeOrder);

	return (
		<View className="p-4 w-full">
			<View className="flex-row gap-3 w-full">
				<Pressable
					className="w-full"
					onPress={() => {
						if (isUnpaid) {
							// offer to pay
							router.push(`/payment?orderId=${order.order_id}` as Href);
						} else {
							// offer to complete
							completeOrder(order.order_id);
						}
					}}>
					<View
						className={twMerge(
							"flex-row items-center justify-center gap-4 rounded-xl p-3",
							isUnpaid ? "bg-primary" : "bg-green-500/75 border-green-700",
						)}>
						{isUnpaid ? (
							<CreditCard
								width={24}
								height={24}
								strokeWidth={2}
								color="white"
							/>
						) : (
							<Check width={24} height={24} strokeWidth={2} color="white" />
						)}

						<Text className="text-base font-bold text-white">
							{isUnpaid ? "Pay" : "Complete"}
						</Text>
					</View>
				</Pressable>
			</View>
		</View>
	);
}

const OrderSummary = ({
	order,
	containerMaxHeight,
}: {
	order: Order;
	containerMaxHeight?: number;
}) => {
	const isKitchenComplete = order.order_status === 2;
	const items = order?.items ?? [];
	const [orderInfoModalOpen, setOrderInfoModalOpen] = useState(false);

	return (
		<View
			className={twMerge(
				"bg-darkerBg rounded-2xl overflow-hidden border-2 border-[rgba(255,255,255,0.25)] grow-0 shrink h-[30rem] w-full",
				isKitchenComplete && "opacity-60",
			)}
			style={{
				elevation: 10,
				...(containerMaxHeight ? { maxHeight: containerMaxHeight } : {}),
			}}>
			<OrderInfoModal
				order={order}
				open={orderInfoModalOpen}
				setOpen={setOrderInfoModalOpen}
			/>
			<View className="p-5 bg-lighterBg">
				{/* header */}
				<OrderSummaryHeader
					order={order}
					orderInfoModalOpen={orderInfoModalOpen}
					setOrderInfoModalOpen={setOrderInfoModalOpen}
				/>
			</View>

			<ScrollView
				className="min-h-0"
				contentContainerClassName="p-4"
				nestedScrollEnabled
				scrollEventThrottle={16}>
				{items.map((item, index) => (
					<OrderSummaryItem
						key={
							item.order_item_id ?? `${order.order_id}-${item.item_id}-${index}`
						}
						orderId={order.order_id}
						item={item}
					/>
				))}
			</ScrollView>

			<View className="px-4">
				<OrderSummaryChargeBreakdown order={order} />
			</View>

			{/* footer */}
			<OrderFooter order={order} />
		</View>
	);
};

export default memo(OrderSummary);
