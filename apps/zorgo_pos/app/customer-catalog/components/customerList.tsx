import { View, ScrollView, Pressable, Text } from "react-native";
import { twMerge } from "tailwind-merge";
import { getRandomColor } from "@zorgo/universal/utils/misc";
import { Check, NavArrowRight } from "iconoir-react-native";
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
	
	const bg = getRandomColor(JSON.stringify(customer.phone || customer));

	const initials =
		`${customer.first_name?.[0] ?? ""}${customer.last_name?.[0] ?? ""}`.toUpperCase();
		
	return (
		<View
			className="w-9 h-9 rounded-full items-center justify-center"
			style={{
				backgroundColor: bg,
			}}>
			<Text className="text-white text-base font-semibold">{initials}</Text>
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
		<View className="flex-1">
			<ScrollView
				keyboardShouldPersistTaps="handled"
				showsVerticalScrollIndicator={false}>
				{customers.map((customer, index) => {
					const isSelected = selected?.customer_id === customer.customer_id;
					return (
						<Pressable
							key={`${customer.customer_id}-${index}`}
							onPress={() => (isSelected ? onDeselect() : onSelect(customer))}
							style={{
								backgroundColor: isSelected
									? Color(branding.primary).alpha(0.1).toString()
									: undefined,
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
								<Check
									width={16}
									height={16}
									color={Color(branding.primaryForeground).toString()}
									strokeWidth={2}
								/>
							) : (
								<NavArrowRight
									width={16}
									height={16}
									color={Color(branding.primaryForeground).toString()}
									strokeWidth={2}
								/>
							)}
						</Pressable>
					);
				})}
			</ScrollView>
		</View>
	);
}

