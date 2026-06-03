import { View, Text, ScrollView, Pressable } from 'react-native';
import { twMerge } from 'tailwind-merge';
import { getRandomColor } from '@zorgo/universal/utils/misc';
import { Check } from 'iconoir-react-native';
import type { Customer } from '@zorgo/universal';

interface SearchResultsProps {
	results: Customer[];
	isSearching: boolean;
	selected: Customer | null;
	onSelect: (customer: Customer) => void;
	onDeselect: () => void;
}

function Avatar({ customer }: { customer: Customer }) {
	const initials = `${customer.first_name?.[0] ?? ''}${customer.last_name?.[0] ?? ''}`.toUpperCase();
	const bg = getRandomColor(JSON.stringify(customer));
	return (
		<View
			style={{
				width: 36,
				height: 36,
				borderRadius: 18,
				backgroundColor: bg,
				alignItems: 'center',
				justifyContent: 'center',
			}}
		>
			<Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>{initials}</Text>
		</View>
	);
}

export default function SearchResults({
	results,
	isSearching,
	selected,
	onSelect,
	onDeselect,
}: SearchResultsProps) {
	return (
		<View className="flex-1 mt-4">
			{(results.length > 0 || isSearching) && (
				<Text className="text-white/40 text-xs font-semibold uppercase tracking-wide mb-2">
					{isSearching ? 'Searching...' : `Results ${results.length}`}
				</Text>
			)}
			<ScrollView
				keyboardShouldPersistTaps="handled"
				showsVerticalScrollIndicator={false}
			>
				{results.map((customer) => {
					const isSelected = selected?.customer_id === customer.customer_id;
					return (
						<Pressable
							key={customer.customer_id}
							onPress={() =>
								isSelected ? onDeselect() : onSelect(customer)
							}
							className={twMerge(
								'flex-row items-center gap-3 px-4 py-3.5 border-b border-faintWhite/20',
								isSelected && 'bg-primary/10 border-l-2 border-l-primary',
							)}
						>
							<Avatar customer={customer} />
							<View className="flex-1">
								<Text className="text-white font-semibold text-base">
									{customer.first_name} {customer.last_name}
								</Text>
								{!!customer.phone && (
									<Text className="text-white/50 text-sm">{customer.phone}</Text>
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
										borderColor: 'rgba(255,255,255,0.2)',
										transform: [{ rotate: '-45deg' }],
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
