import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import BrandingStore from "@zorgo/universal/store/BrandingStore";

const WIDTH_PRESETS = [
	{ label: "Narrow", value: 200 },
	{ label: "Normal", value: 300 },
	{ label: "Wide", value: 400 },
] as const;

export default function ReceiptWidthPicker({
	value,
	onChange,
}: {
	value: number;
	onChange: (width: number) => void;
}) {
	const isCustom = !WIDTH_PRESETS.some((p) => p.value === value);
	const [showCustom, setShowCustom] = useState(isCustom);
	const primaryColor = BrandingStore((state) => state.branding?.primary_color);
	const primaryText = BrandingStore((state) => state.branding?.primary_text);

	return (
		<View className="mb-8">
			<Text className="text-xl font-semibold text-fontColor mb-2">
				Receipt Width
			</Text>
			<Text className="text-base mb-3 text-gray-800">
				Adjust if the receipt is too wide or narrow for your printer.
			</Text>

			<View className="flex flex-row gap-2 mb-3">
				{WIDTH_PRESETS.map((preset) => {
					const selected = !showCustom && value === preset.value;
					return (
						<Pressable
							key={preset.value}
							onPress={() => {
								setShowCustom(false);
								onChange(preset.value);
							}}
							className="p-4 w-32 rounded-xl bg-gray-200"
							style={selected ? { backgroundColor: primaryColor } : undefined}>
							<Text
								className="text-lg font-bold text-gray-700"
								style={selected ? { color: primaryText } : undefined}>
								{preset.label}
							</Text>
							<Text
								className="text-sm text-gray-500"
								style={selected ? { color: primaryText } : undefined}>
								{preset.value}px
							</Text>
						</Pressable>
					);
				})}
				<Pressable
					onPress={() => setShowCustom(true)}
					className="p-4 w-32 rounded-xl bg-gray-200"
					style={showCustom ? { backgroundColor: primaryColor } : undefined}>
					<Text
						className="text-lg font-bold text-gray-700"
						style={showCustom ? { color: primaryText } : undefined}>
						Custom
					</Text>
					{showCustom && (
						<TextInput
							className="rounded-xl text-sm text-left w-32"
							style={{ color: primaryText }}
							keyboardType="numeric"
							defaultValue={value.toString()}
							onChangeText={(v) => {
								const width = Number(v);
								if (!isNaN(width) && width > 0) onChange(width);
							}}
						/>
					)}
				</Pressable>
			</View>
		</View>
	);
}
