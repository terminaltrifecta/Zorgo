import { MenuItem } from "@zorgo";
import { router } from "expo-router";
import React, { useMemo } from "react";
import { Pressable, View, Text } from "react-native";
import { StyleSheet } from "react-native";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";

export default function Item({ item }: { item: MenuItem }) {
	// Get price display - show range if variants have different prices
	const priceDisplay = useMemo(() => {
		if (!item.variants || item.variants.length === 0) return "$0.00";

		const prices = item.variants.map((v) => v.price);
		const minPrice = Math.min(...prices);
		const maxPrice = Math.max(...prices);

		if (minPrice === maxPrice) {
			return `$${(minPrice / 100).toFixed(2)}`;
		}
		return `$${(minPrice / 100).toFixed(2)}`; // I think we should only show min price
	}, [item.variants]);

	// Get components from the first variant for display
	const componentsDisplay = useMemo(() => {
		if (!item.variants || item.variants.length === 0) return "";
		const firstVariant = item.variants[0];
		if (!firstVariant.components || firstVariant.components.length === 0)
			return "";
		return firstVariant.components
			.map((component) => component.name)
			.join(", ");
	}, [item.variants]);

	return (
		<View
			className="w-[31%] h-[150px] bg-background rounded-2xl p-4 border-0 border-[rgba(75,75,100,0.05)]"
			
		>
			<AnimatedButton
				onPress={() =>
					router.push(`/itemCustomization?base_item_id=${item.base_item_id}`)}>
				<View className="justify-between h-full w-full">
					
					<View className="flex-1">
						<Text
							ellipsizeMode="middle"
							numberOfLines={2}
							className="text-2xl font-bold text-fontColor"
						>
							{item?.name}
						</Text>
					
						<Text
							className="text-md text-fontColor opacity-75"
							numberOfLines={3}
							ellipsizeMode="tail"
						>
							{componentsDisplay}
						</Text>
					</View>
				

				
					<Text className="text-right font-bold text-xl text-fontColor opacity-75">
						{priceDisplay}
					</Text>
				</View>
			</AnimatedButton>

		</View>
	);
}

const styles = StyleSheet.create({
	shadow: {
		shadowColor: "#000",
		shadowOffset: { width: 0, height: 4 },
		shadowOpacity: 0.25,
		shadowRadius: 10,
		elevation: 10,
	},
});
