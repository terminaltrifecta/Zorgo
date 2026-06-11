import { createElement, useState, useRef } from "react";
import { View, Text, TextInput, ScrollView } from "react-native";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import PaymentFooter from "./PaymentFooter";

const BILLS = [500, 1000, 2000, 5000, 10000];

export function getCashPresets(total: number): Preset[] {
	const above = BILLS.filter((b) => b > total);
	return [{ amount: total }, ...above.slice(0, 2).map((a) => ({ amount: a }))];
}

export function getSplitPresets(remaining: number): Preset[] {
	const half = Math.ceil(remaining / 2);
	if (remaining === half) return [{ label: "Full amount", amount: remaining }];
	return [
		{ label: "Full amount", amount: remaining },
		{ label: "Half", amount: half },
	];
}

export interface Preset {
	label?: string;
	amount: number;
}

export default function AmountPicker({
	presets,
	max,
	onConfirm,
}: {
	presets: Preset[];
	max?: number;
	onConfirm: (amount: number) => void;
}) {
	const [selected, setSelected] = useState<number | null>(null);
	const [displayValue, setDisplayValue] = useState("");
	const inputRef = useRef<TextInput>(null);

	const handleCustomChange = (text: string) => {
		const raw = text.startsWith("$") ? text.slice(1) : text;
		if (raw !== "" && !/^\d*\.?\d{0,2}$/.test(raw)) return;
		setDisplayValue(raw === "" ? "" : `$${raw}`);
		setSelected(null);
	};

	const raw = displayValue.startsWith("$") ? displayValue.slice(1) : displayValue;
	const cents = raw ? Math.round(parseFloat(raw) * 100) : 0;
	const centsValid = cents > 0 && (max === undefined || cents <= max);
	const confirmed = displayValue !== "" ? (centsValid ? cents : null) : selected;

	return (
		<View style={{ flex: 1 }}>
			<ScrollView
				style={{ flex: 1 }}
				keyboardShouldPersistTaps="handled"
				contentContainerStyle={{
					flexGrow: 1,
					justifyContent: "center",
					padding: 24,
				}}
			>
				<View className="flex-row flex-wrap justify-center gap-3">
					{presets.map((preset) => (
						<AnimatedButton
							key={preset.amount}
							onPress={() => {
								setSelected(preset.amount);
								setDisplayValue("");
							}}
							className={`flex-1 rounded-xl p-8 min-w-[120px] border-2 items-center justify-center ${
								selected === preset.amount && displayValue === ""
									? "bg-primary border-primary"
									: "bg-lighterBg border-faintWhite"
							}`}
							style={{ elevation: 10 }}
						>
							<Text className="text-3xl font-semibold text-white">
								${(preset.amount / 100).toFixed(2)}
							</Text>
							{preset.label && (
								<Text className="text-sm text-white/60 mt-1">{preset.label}</Text>
							)}
						</AnimatedButton>
					))}

					<AnimatedButton
						className={`flex-1 min-w-[120px] rounded-xl py-6 border-2 items-center justify-center ${
							displayValue !== "" ? "bg-primary border-primary" : "bg-lighterBg border-faintWhite"
						}`}
						style={{ elevation: 10 }}
						onPress={() => inputRef.current?.focus()}
					>
						<Text className="text-white text-base opacity-60 mb-1">Custom</Text>
						{createElement(TextInput, {
							ref: inputRef,
							style: {
								color: "#ffffff",
								fontSize: 30,
								fontWeight: "600",
								textAlign: "center",
								width: "100%",
								paddingHorizontal: 8,
							},
							keyboardType: "numeric",
							placeholder: "$0.00",
							placeholderTextColor: "#ffffff55",
							value: displayValue,
							onChangeText: handleCustomChange,
						})}
					</AnimatedButton>
				</View>
			</ScrollView>
			<PaymentFooter
				label="Confirm"
				disabled={confirmed === null}
				onPress={() => {
					if (confirmed !== null) onConfirm(confirmed);
				}}
			/>
		</View>
	);
}
