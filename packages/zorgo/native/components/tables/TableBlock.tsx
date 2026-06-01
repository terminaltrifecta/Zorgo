import React from "react";
import { Text, TouchableOpacity } from "react-native";
import { twMerge } from "tailwind-merge";
import { Table } from "../../../universal/schemas";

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


	// <BottomNavButton
	// className={twMerge(
	// 	"flex-row border-2 border-faintWhite justify-center items-center gap-4 p-3 px-5 rounded-xl bg-primary",
	// 	checkoutDisabled && "opacity-20",
	// )}
	// onPress={handleContinue}
	// disabled={checkoutDisabled}>

	return (
		<TouchableOpacity
			activeOpacity={0.7}
			onPress={!isUnavailable && onPress ? () => onPress(table) : undefined}
			disabled={isUnavailable}
			className={twMerge(
				"flex-1 w-full h-full items-center justify-center overflow-hidden bg-primary border-2 border-faintWhite rounded-xl",
				table.shape === "round" ? "rounded-full" : "rounded-xl",
				isUnavailable ? "opacity-40" : "opacity-100",
				!backgroundColor && "bg-white/15",
				selected && "border-2 border-white",
			)}
			style={backgroundColor ? { backgroundColor } : undefined}
		>
			<Text
				numberOfLines={1}
				className="text-xs font-semibold text-center px-1"
				style={textColor ? { color: textColor } : undefined}
			>
				{table.label ?? String(table.table_number)}
			</Text>
		</TouchableOpacity>
	);
}
