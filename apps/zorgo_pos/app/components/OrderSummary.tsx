import {
	View,
	Text,
	ScrollView,
	type ViewStyle,
	Pressable,
} from "react-native";
import {
	aggergateCharges,
	CartStore,
	Charge,
	Order,
	OrderItem,
	OrderStore,
} from "@zorgo";
import { formatPrice } from "@zorgo/universal/utils/receiptUtils";
import { format, isToday } from "date-fns";
import {
	isOrderCancelled,
	isOrderCompleted,
	isOrderKitchenDone,
	isOrderPaid,
	isOrderPartiallyPaid,
} from "../hooks/useOrderFilters";
import { twMerge } from "tailwind-merge";
import { Href, router } from "expo-router";
import { openOrderInfoModal } from "./ModalMounter";
import { CreditCard, Check, MoreVert } from "iconoir-react-native";
import { memo } from "react";
import { getOrderDueTime, getOrderType, getTableDisplay, orderRef } from "@zorgo/universal/utils/orderUtils";
import { groupItemPortions } from "@zorgo/universal/utils/portionUtils";
import { PortionGlyph } from "@zorgo/native/components";
import { calculateOrderSubtotal } from "@zorgo/universal/utils/priceUtils";
import useTableStore from "@zorgo/universal/store/TableStore";
import { MenuStore } from "@zorgo/universal";

function OrderSummaryItem({
	orderId,
	item,
}: {
	orderId: number;
	item: OrderItem;
}) {
	const portionGroups = groupItemPortions(item);

	return (
		<View className="flex-row mb-1 md:mb-2 ">
			<View className="flex-1">
				<Text className="text-base md:text-xl font-bold b text-white">
					{item.quantity} x
				</Text>
			</View>

			<View className="flex-[4]">
				<Text className="text-base md:text-xl font-semibold text-white">{item.name}</Text>

					{item.name_translations &&
						Object.values(item.name_translations).map((translated) => (
							<Text
								key={translated}
								className="text-base md:text-xl font-semibold text-white"
								style={{ writingDirection: "rtl" }}>
								{translated}
							</Text>
						))}

				<View className="gap-2 ml-2 mt-2">
					{portionGroups.map((group) => (
						<View key={group.portion ?? "whole"} className="gap-2">
							{/* a section heading only where sections exist —
								items with no scheme render exactly as before */}
							{!!item.portion_scheme && (
								<View className="flex-row items-center gap-2">
									<PortionGlyph
										portion={group.portion}
										scheme={item.portion_scheme}
										size={18}
										color="white"
									/>
									<Text className="md:text-xl font-semibold text-white">
										{group.label}
									</Text>
								</View>
							)}

							<View className={item.portion_scheme ? "gap-2 ml-4" : "gap-2"}>
								{/* selections */}
								{group.selections.map((ruleSelection, ruleSelectionIndex) => (
									<View key={ruleSelectionIndex}>
										<View className="flex-row justify-between">
											<Text className="md:text-xl font-semibold text-white">
												{ruleSelection.group_name}:{" "}
												<Text className="md:text-xl text-white font-normal opacity-50">
													{ruleSelection.selections
														.map((s) => s.name)
														.join(", ")}
												</Text>
											</Text>
										</View>
									</View>
								))}

								{group.additions.length > 0 && (
									<View>
										<Text className="md:text-xl text-white opacity-75">
											{group.additions.map((c) => c.name).join(", ")}
										</Text>
									</View>
								)}

								{/* removed components */}
								{group.removals.length > 0 && (
									<View>
										<Text className="md:text-xl font-semibold text-white">
											Removed Ingredients:{" "}
											<Text className="md:text-xl text-white font-normal opacity-50">
												{group.removals.map((c) => c.name).join(", ")}
											</Text>
										</Text>
									</View>
								)}
							</View>
						</View>
					))}

					{item.comments ? (
						<Text className="text-base md:text-xl italic font-semibold text-white opacity-50">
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

	const subtotal = order.subtotal ?? calculateOrderSubtotal({ order });
	const hasDiscount = order.discount && order.discount > 0;
	const remaining = order.total! - amountPaid;

	const partiallyPaid = isOrderPartiallyPaid(order);

	const tips = order.charges.reduce(
		(acc, charge) => acc + (charge.tip || 0),
		0,
	);

	return (
		<View className="mt-2 md:mt-4 border-t-2 border-[rgba(255,255,255,0.1)] pt-2 md:pt-3 gap-1 md:gap-1.5">
			{/* subtotal */}
			<View className="flex-row justify-between opacity-75">
				<Text className="text-base md:text-xl font-bold text-white">Subtotal</Text>
				<View className="flex flex-row gap-2">
					{hasDiscount ? (
						<Text className="text-base md:text-xl font-bold text-white">
							{formatPrice(subtotal - order.discount!)}
						</Text>
					) : null}
					<Text
						className={twMerge(
							"text-base md:text-xl font-bold text-white",
							hasDiscount && "opacity-50 line-through",
						)}>
						{formatPrice(subtotal)}
					</Text>
				</View>
			</View>

			{/* tip */}
			{tips > 0 && (
				<View className="flex-row justify-between opacity-75">
					<Text className="text-base md:text-xl font-bold text-white">Tip</Text>
					<Text className="text-base md:text-xl font-bold text-white">
						{formatPrice(tips)}
					</Text>
				</View>
			)}

			{/* total */}
			{!partiallyPaid && (
				<View className={twMerge("flex-row justify-between")}>
					<Text className="text-base md:text-xl font-bold text-white">Total</Text>
					<Text className="text-base md:text-xl font-bold text-white">
						{formatPrice(order.total || 0)}
					</Text>
				</View>
			)}

			{/* remaining */}
			{partiallyPaid && (
				<View className="flex-row justify-between">
					<Text className="text-base md:text-xl font-bold text-white">Remaining</Text>
					<Text className="text-base md:text-xl font-bold text-white">
						{formatPrice(remaining)}
					</Text>
				</View>
			)}
		</View>
	);
}

function OrderSummaryHeader({ order }: { order: Order }) {
	const tables = useTableStore((s) => s.tables);
	const deliveryMinutes = MenuStore(
		(s) => s.franchiseDeliveryConfig.delivery_minutes,
	);
	const tableDisplay = getTableDisplay(order.table_number, tables);
	const isHistorical = !isToday(new Date(order.time_placed));
	const isPaid = isOrderPaid(order);
	const isCancelled = isOrderCancelled(order);
	const isUnpaid = !isPaid && !isHistorical && !isCancelled;

	return (
		<Pressable
			onPress={() => openOrderInfoModal(order)}
			style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
			android_ripple={{ color: "rgba(255,255,255,0.1)" }}
		>
			<View className="flex-row justify-between items-center ">
				<View className="flex-1">
					<View className="flex-row items-center gap-2">
						<Text className="text-lg md:text-2xl font-semibold text-white capitalize">
							{order.customer.first_name + " " + order.customer.last_name}
						</Text>
						{isCancelled && (
							<View className="bg-red-500/20 border border-red-500/40 rounded-md px-1.5 py-0.5">
								<Text className="text-xs md:text-sm font-bold text-red-400 uppercase tracking-wide">
									Void
								</Text>
							</View>
						)}
					</View>

					<Text className="text-white text-base md:text-xl opacity-75" numberOfLines={1}>
						#{orderRef(order)}{" "}
						{getOrderType(order.type_id)}
						{tableDisplay ? ` · Table ${tableDisplay}` : ""}
					</Text>

					{isUnpaid && !isHistorical && (
						<Text className="text-white text-base md:text-xl opacity-75">
							Due at {format(getOrderDueTime(order, deliveryMinutes), "h:mm a")}
						</Text>
					)}

					{(isPaid || isHistorical || isCancelled) && (
						<Text className="text-white text-base md:text-xl opacity-75 text-wrap">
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
		<View className="p-3 pt-0 md:p-4 md:pt-0 w-full">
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

						<Text className="text-sm md:text-base font-bold text-white">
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
	const completed = isOrderCompleted(order);
	const cancelled = isOrderCancelled(order);
	const kitchenDone = isOrderKitchenDone(order);
	const items = order?.items ?? [];

	return (
		<View
			className={twMerge(
				"bg-darkerBg rounded-2xl overflow-hidden border-2 grow-0 shrink h-full w-full",
				cancelled
					? "border-red-500/20 opacity-50"
					: kitchenDone
					? "border-green-500/40"
					: "border-[rgba(255,255,255,0.25)]",
			)}
			style={{
				elevation: 10,
				...(containerMaxHeight ? { maxHeight: containerMaxHeight } : {}),
			}}>
			<View className="p-3 md:p-5 bg-lighterBg">
				<OrderSummaryHeader order={order} />
			</View>

			<ScrollView
				className="min-h-0"
				contentContainerClassName="p-3 md:p-4"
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

			<View className="px-3 pb-3 md:px-4 md:pb-4">
				<OrderSummaryChargeBreakdown order={order} />
			</View>

			{/* footer */}
			{!completed && !cancelled && <OrderFooter order={order} />}
		</View>
	);
};

export default memo(OrderSummary);
