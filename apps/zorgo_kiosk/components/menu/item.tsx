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
		return `$${(minPrice / 100).toFixed(2)} - $${(maxPrice / 100).toFixed(2)}`;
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
			className="flex h-[225px] w-[31%] flex-col justify-between rounded-3xl bg-white p-4"
			style={styles.shadow}
		>
			<AnimatedButton
				onPress={() =>
					router.push(`/itemCustomization?base_item_id=${item.base_item_id}`)}>
				<View className="flex flex-col justify-between h-full">
					<View>
						<Text
							ellipsizeMode="middle"
							numberOfLines={2}
							className="text-3xl font-bold text-fontColor">{item?.name}</Text>
					</View>

					<View className="flex-1 justify-start">
						<Text
							className="text-md text-fontColor"
							numberOfLines={3}
							ellipsizeMode="tail"
						>
							{componentsDisplay}
						</Text>
					</View>

					<View>
						<Text className="w-full text-right font-bold text-2xl text-fontColor">
							{priceDisplay}
						</Text>
					</View>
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
