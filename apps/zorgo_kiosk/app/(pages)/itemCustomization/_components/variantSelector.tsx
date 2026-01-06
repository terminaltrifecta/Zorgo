import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { ItemVariant } from "@zorgo";

interface VariantSelectorProps {
	variants: ItemVariant[];
	onSelect: (variant: ItemVariant) => void;
}

export default function VariantSelector({
	variants,
	onSelect,
}: VariantSelectorProps) {
	return (
		<View className="gap-4 flex-row flex-wrap ">
			{variants.map((variant) => (
				<Pressable
					key={variant.item_id}
					onPress={() => onSelect(variant)}
					className="flex h-[180px] w-[30%] flex-col justify-between rounded-3xl bg-white p-3"
					style={styles.shadow}
				>
					<Text className="capitalize text-3xl font-bold text-fontColor">
						{variant.name}
					</Text>
					<Text className="w-full text-right font-bold text-2xl text-fontColor">
						${(variant.price / 100).toFixed(2)}
					</Text>
				</Pressable>
			))}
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
