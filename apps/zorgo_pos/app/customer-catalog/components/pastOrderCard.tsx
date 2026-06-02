import { View, Text } from "react-native";
import { format } from "date-fns";
import type { Order } from "@zorgo/universal";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";

interface PastOrderCardProps {
	order: Order;
	onReorder: () => void;
}

export default function PastOrderCard({ order, onReorder }: PastOrderCardProps) {
	const dateStr = order.time_placed
		? format(new Date(order.time_placed), "MMM d, yyyy \u00b7 h:mm a")
		: "";
	const typeLabel = order.type_id === 2 ? "To Go" : "Dine In";
	const topItems = order.items
		.slice(0, 2)
		.map((i) => i.name)
		.join(", ");
	const moreCount = order.items.length - 2;
	const total = order.total ?? 0;

	return (
		<View className="border border-faintWhite/30 rounded-xl p-4 gap-3 mb-3">
			<View className="flex-row items-center justify-between">
				<Text className="text-white/50 text-xs">{dateStr}</Text>
				<View className="border border-faintWhite/40 rounded-md px-2 py-0.5">
					<Text className="text-white/70 text-xs font-medium">{typeLabel}</Text>
				</View>
			</View>
			<Text className="text-white text-sm" numberOfLines={1}>
				{topItems}
				{moreCount > 0 ? ` +${moreCount} more` : ""}
			</Text>
			<View className="flex-row items-center justify-between">
				<Text className="text-white font-semibold">
					${(total / 100).toFixed(2)}
				</Text>
				<AnimatedButton
					className="bg-primary rounded-xl px-3 py-1.5"
					onPress={onReorder}>
					<Text className="text-white font-semibold text-sm">Reorder</Text>
				</AnimatedButton>
			</View>
		</View>
	);
}
