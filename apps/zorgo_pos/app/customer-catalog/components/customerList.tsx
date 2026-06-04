import { View, Text, ScrollView, Pressable } from "react-native";
import { twMerge } from "tailwind-merge";
import { getRandomColor } from "@zorgo/universal/utils/misc";
import { Check, NavArrowRight } from "iconoir-react-native";
import Color from "color";
import type { Customer } from "@zorgo/universal";
import useBrandingStore from "@zorgo/universal/store/BrandingStore";

interface CustomerListProps {
	customers: Customer[];
	isSearching: boolean;
	name: string;
	phone: string;
	mode: "mid-order" | "checkout";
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
			<Text className="text-white text-base font-semibold">{initials}</Text>
		</View>
	);
}

export default function CustomerList({
	customers,
	name,
	phone,
	mode,
	isSearching,
	selected,
	onSelect,
	onDeselect,
}: CustomerListProps) {
	const branding = useBrandingStore((state) => state.branding);

	return (
		<View className="flex-1 mt-4">
			{(customers.length > 0 || isSearching) && (
				<Text className="mt-8 text-white/40 text-lg">
					{isSearching ? "Searching..." : `Results ${customers.length}`}
				</Text>
			)}

			{customers.length === 0 && !isSearching && name.trim() && (
				<Text className="mt-8 text-white/40 text-lg">
					{getMessage(name, mode, phone)}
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
								backgroundColor: isSelected
									? Color(branding.primary_color).alpha(0.1).toString()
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
									color={Color(branding.primary_text).toString()}
									strokeWidth={2}
								/>
							) : (
								<NavArrowRight
									width={16}
									height={16}
									color={Color(branding.primary_text).toString()}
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

function getMessage(name: string, mode: string, phone: string): string {
	// if name, use it

	// change action name based on mode

	// only suggest creating if name + phone are present. if one is missing, say "input x to create a customer"

	let message = "";

	message = `No results for "${name}" found.`;

	if (name && !phone) {
		message = `No results for "${name}" found. Input a phone number to create a new customer!`;
	}

	if (!name && phone) {
		message = `No results for "${phone}" found. Input a name to create a new customer!`;
	}

	if (name && phone) {
		message = `No results for "${name}" found. Click "${mode === "mid-order" ? "set customer" : "proceed"}" to create a new customer!`;
	}

	return message;
}
