import { View, Text } from "react-native";
import { format } from "date-fns";
import type { Order } from "@zorgo/universal";
import { getOrderType } from "@zorgo/universal/utils/orderUtils";
import { calculateOrderSubtotal } from "@zorgo/universal/utils/priceUtils";
import { formatPrice } from "@zorgo/universal/utils/receiptUtils";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";

interface PastOrderCardProps {
	order: Order;
	onReorder: () => void;
}

function displayTotalCents(order: Order): number {
	if (order.total != null && order.total > 0) return order.total;
	if (order.subtotal != null && order.subtotal > 0) return order.subtotal;
	return calculateOrderSubtotal({ order });
}

export default function PastOrderCard({ order, onReorder }: PastOrderCardProps) {
	const dateStr = order.time_placed
		? format(new Date(order.time_placed), "MMM d, yyyy \u00b7 h:mm a")
		: "";
	const typeLabel = getOrderType(order.type_id);
	const topItems = order.items
		.slice(0, 2)
		.map((i) => i.name)
		.join(", ");
	const moreCount = order.items.length - 2;
	const totalCents = displayTotalCents(order);

	return (
		<View className="border border-faintWhite/30 rounded-xl p-4 gap-2.5 mb-3">
			<Text className="text-white/50 text-xs">{dateStr}</Text>
			<View className="self-start border border-faintWhite/40 rounded-md px-2 py-0.5">
				<Text className="text-white/70 text-xs font-medium">{typeLabel}</Text>
			</View>
			<Text className="text-white text-sm" numberOfLines={2}>
				{topItems}
				{moreCount > 0 ? ` +${moreCount} more` : ""}
			</Text>
			<Text className="text-white font-semibold text-base">
				{formatPrice(totalCents)}
			</Text>
			<AnimatedButton
				className="bg-primary rounded-xl py-2.5 items-center w-full"
				onPress={onReorder}>
				<Text className="text-white font-semibold text-sm">Reorder</Text>
			</AnimatedButton>
		</View>
	);
}
