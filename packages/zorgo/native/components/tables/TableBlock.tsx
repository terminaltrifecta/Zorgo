import React from "react";
import { Text, TouchableOpacity } from "react-native";
import { Table } from "../../universal/schemas";

interface TableBlockProps {
	table: Table;
	selected?: boolean;
	onPress?: (table: Table) => void;
	backgroundColor?: string;
	textColor?: string;
}

export function TableBlock({
	table,
	selected,
	onPress,
	backgroundColor,
	textColor,
}: TableBlockProps) {
	const isUnavailable = table.available === false || !table.reservable;

	return (
		<TouchableOpacity
			activeOpacity={0.7}
			onPress={!isUnavailable && onPress ? () => onPress(table) : undefined}
			disabled={isUnavailable}
			style={{
				flex: 1,
				width: "100%",
				height: "100%",
				alignItems: "center",
				justifyContent: "center",
				overflow: "hidden",
				borderRadius: table.shape === "round" ? 9999 : 12,
				backgroundColor: backgroundColor ?? "rgba(255,255,255,0.15)",
				opacity: isUnavailable ? 0.4 : 1,
				...(selected ? { borderWidth: 2, borderColor: "white" } : {}),
			}}
		>
			<Text
				numberOfLines={1}
				style={{
					color: textColor ?? "white",
					fontSize: 12,
					fontWeight: "600",
					lineHeight: 16,
					paddingHorizontal: 4,
					textAlign: "center",
				}}
			>
				{table.label ?? String(table.table_number)}
			</Text>
		</TouchableOpacity>
	);
}
