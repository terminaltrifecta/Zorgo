import { createElement, useState, useRef } from "react";
import {
	KeyboardAvoidingView,
	Platform,
	TextInput,
	View,
	Text,
	ScrollView,
} from "react-native";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { Button } from "@zorgo/native/components";
import BackButton from "../../components/BackButton";

// Denominations in cents: $5, $10, $20, $50, $100
const BILLS = [500, 1000, 2000, 5000, 10000];

function getCashPresets(total: number): number[] {
	const above = BILLS.filter((b) => b > total);
	return [total, ...above.slice(0, 2)];
}

export default function AmountPicker({
	total,
	onConfirm,
	onBack,
}: {
	total: number;
	onConfirm: (amount: number) => void;
	onBack?: () => void;
}) {
	const [selected, setSelected] = useState<number | null>(null);
	const [customInput, setCustomInput] = useState("");
	const inputRef = useRef<TextInput>(null);

	const presets = getCashPresets(total);
	const customCents = Math.round(parseFloat(customInput) * 100);
	const customValid = !isNaN(customCents) && customCents > 0;
	const confirmed = customValid ? customCents : selected;

	const handleCustomChange = (val: string) => {
		const sanitized = val
			.replace(/[^0-9.]/g, "")
			.replace(/(\..*?)\..*/g, "$1")
			.replace(/(\.\d{2})\d+/g, "$1");
		setCustomInput(sanitized);
		setSelected(null);
	};

	const content = (
		<>
			{onBack && <BackButton onPress={onBack} />}
			<ScrollView
				className="flex-1 p-8"
				keyboardShouldPersistTaps="handled"
				contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
			>
				<Text className="text-white text-center text-3xl font-bold mb-1">
					Cash Payment
				</Text>
				<Text className="text-white/50 text-center text-lg mb-6">
					${(total / 100).toFixed(2)} due
				</Text>

				<View className="flex-row flex-wrap justify-center gap-3 w-3/4 mx-auto">
					{presets.map((amount) => (
						<AnimatedButton
							key={amount}
							onPress={() => { setSelected(amount); setCustomInput(""); }}
							className={`flex-1 rounded-xl p-8 min-w-[100px] border-2 items-center justify-center ${
								selected === amount && !customValid
									? "bg-primary border-primary"
									: "bg-lighterBg border-faintWhite"
							}`}
							style={{ elevation: 10 }}
						>
							<Text className="text-3xl font-semibold text-white">
								${(amount / 100).toFixed(2)}
							</Text>
						</AnimatedButton>
					))}

					<AnimatedButton
						className={`flex-1 min-w-[100px] rounded-xl py-6 border-2 items-center justify-center ${
							customValid ? "bg-primary border-primary" : "bg-lighterBg border-faintWhite"
						}`}
						style={{ elevation: 10 }}
						onPress={() => inputRef.current?.focus()}
					>
						<Text className="text-white text-base opacity-60 mb-1">Custom</Text>
						{createElement(TextInput, {
							ref: inputRef,
							style: { color: "#ffffff", fontSize: 30, fontWeight: "600", textAlign: "center", width: "100%", paddingHorizontal: 8 },
							keyboardType: "numeric",
							placeholder: "0.00",
							placeholderTextColor: "#ffffff55",
							value: customInput,
							onChangeText: handleCustomChange,
						})}
					</AnimatedButton>
				</View>

			{confirmed !== null && (
				<View className="mt-6 items-center">
					<Button
						type="action"
						label={`Confirm`}
						onPress={() => onConfirm(confirmed)}
					/>
				</View>
			)}
			</ScrollView>
		</>
	);

	return createElement(
		KeyboardAvoidingView,
		{
			behavior: Platform.OS === "ios" ? "padding" : "height",
			style: { flex: 1, backgroundColor: "#32323C" },
		},
		content,
	);
}
