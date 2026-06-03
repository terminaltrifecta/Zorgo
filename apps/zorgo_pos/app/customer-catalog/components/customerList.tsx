import { View, Text, ScrollView, Pressable } from "react-native";
import { twMerge } from "tailwind-merge";
import { getRandomColor } from "@zorgo/universal/utils/misc";
import { Check } from "iconoir-react-native";
import Color from "color";
import type { Customer } from "@zorgo/universal";
import useBrandingStore from "@zorgo/universal/store/BrandingStore";

interface CustomerListProps {
	customers: Customer[];
	isSearching: boolean;
	selected: Customer | null;
	onSelect: (customer: Customer) => void;
	onDeselect: () => void;
}

function Avatar({ customer }: { customer: Customer }) {
	const initials =
		`${customer.first_name?.[0] ?? ""}${customer.last_name?.[0] ?? ""}`.toUpperCase();
	const bg = getRandomColor(JSON.stringify(customer));
	return (
		<View
			className="w-9 h-9 rounded-full items-center justify-center"
			style={{
				backgroundColor: bg,
			}}>
			<Text className="text-white text-base font-semibold">
				{initials}
			</Text>
		</View>
	);
}

export default function CustomerList({
	customers,
	isSearching,
	selected,
	onSelect,
	onDeselect,
}: CustomerListProps) {
	const branding = useBrandingStore((state) => state.branding);

	return (
		<View className="flex-1 mt-4">
			{(customers.length > 0 || isSearching) && (
				<Text className="text-white/40 text-xs font-semibold uppercase tracking-wide mb-2">
					{isSearching ? "Searching..." : `Results ${customers.length}`}
				</Text>
			)}
			<ScrollView
				keyboardShouldPersistTaps="handled"
				showsVerticalScrollIndicator={false}>
				{customers.map((customer) => {
					const isSelected = selected?.customer_id === customer.customer_id;
					return (
						<Pressable
							key={customer.customer_id}
							onPress={() => (isSelected ? onDeselect() : onSelect(customer))}
							style={{
								backgroundColor: selected ? Color(branding.primary_color)
									.alpha(0.1)
									.toString() : undefined,
							}}
							className={twMerge(
								"flex-row items-center gap-3 px-4 py-3.5 border-b border-faintWhite/20",
								isSelected && "border-l-2 border-l-primary",
							)}>
							<Avatar customer={customer} />
							<View className="flex-1">
								<Text className="text-white font-semibold text-base">
									{customer.first_name} {customer.last_name}
								</Text>
								{!!customer.phone && (
									<Text className="text-white/50 text-sm">
										{customer.phone}
									</Text>
								)}
							</View>
							{isSelected ? (
								<Check width={16} height={16} color="#5b8dee" strokeWidth={2} />
							) : (
								<View
									style={{
										width: 8,
										height: 13,
										borderRightWidth: 1.75,
										borderBottomWidth: 1.75,
										borderColor: "rgba(255,255,255,0.2)",
										transform: [{ rotate: "-45deg" }],
									}}
								/>
							)}
						</Pressable>
					);
				})}
			</ScrollView>
		</View>
	);
}
