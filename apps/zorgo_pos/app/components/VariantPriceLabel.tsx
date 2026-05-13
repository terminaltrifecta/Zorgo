import { StyleSheet, Text, View } from "react-native";

function fmt(cents: number) {
	return `$${(cents / 100).toFixed(2)}`;
}

export interface VariantPriceLabelProps {
	/** Base / list price in cents */
	priceCents: number;
	/** Promotional display price in cents (from menu `display_price`) */
	displayPriceCents?: number | null;
	/** `darkBg` = white text on POS tiles / rule modal; `lightBg` = dark text on white variant tiles */
	tone?: "darkBg" | "lightBg";
	/** Text size token */
	size?: "md" | "lg";
}

/**
 * When `display_price` beats `price`, shows sale price first with original struck through.
 */
export function VariantPriceLabel({
	priceCents,
	displayPriceCents,
	tone = "darkBg",
	size = "md",
}: VariantPriceLabelProps) {
	const sale =
		displayPriceCents != null &&
		displayPriceCents < priceCents &&
		displayPriceCents >= 0;

	if (!sale) {
		const singleClass =
			tone === "darkBg"
				? size === "lg"
					? "text-white text-xl opacity-50"
					: "text-white text-lg opacity-50"
				: size === "lg"
					? "text-lg text-neutral-800"
					: "text-base text-neutral-800";
		return <Text className={singleClass}>{fmt(priceCents)}</Text>;
	}

	if (tone === "lightBg") {
		const fontSize = size === "lg" ? 18 : 16;
		return (
			<View style={styles.row}>
				<Text style={[styles.saleLight, { fontSize }]}>{fmt(displayPriceCents)}</Text>
				<Text style={[styles.strikeLight, { fontSize }]}>{fmt(priceCents)}</Text>
			</View>
		);
	}

	const saleCls =
		size === "lg"
			? "text-white text-xl font-semibold"
			: "text-white text-lg font-semibold";
	const strikeCls =
		size === "lg"
			? "text-white text-xl opacity-50 line-through"
			: "text-white text-lg opacity-50 line-through";
	return (
		<View className="flex-row items-center gap-2 flex-wrap">
			<Text className={saleCls}>{fmt(displayPriceCents)}</Text>
			<Text className={strikeCls}>{fmt(priceCents)}</Text>
		</View>
	);
}

const styles = StyleSheet.create({
	row: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		flexWrap: "wrap",
		marginTop: 4,
	},
	saleLight: {
		fontWeight: "700",
		color: "rgb(22, 101, 52)",
	},
	strikeLight: {
		fontWeight: "600",
		color: "rgb(100, 100, 100)",
		textDecorationLine: "line-through",
	},
});
