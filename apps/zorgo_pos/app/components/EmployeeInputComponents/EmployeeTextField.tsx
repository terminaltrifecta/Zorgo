import { Text, TextInput, View } from "react-native";

export function EmployeeTextField({
	label,
	value,
	onChangeText,
	autoCapitalize = "none",
	keyboardType = "default",
	autoComplete,
	maxLength,
}: {
	label: string;
	value: string;
	onChangeText: (value: string) => void;
	autoCapitalize?: "none" | "sentences" | "words" | "characters";
	keyboardType?: "default" | "email-address" | "phone-pad";
	autoComplete?: "email" | "tel" | "name" | "given-name" | "family-name";
	maxLength?: number;
}) {
	return (
		<View className="gap-2">
			<Text className="text-base font-bold text-white/80">{label}</Text>
			<TextInput
				value={value}
				onChangeText={onChangeText}
				autoCapitalize={autoCapitalize}
				autoComplete={autoComplete}
				keyboardType={keyboardType}
				maxLength={maxLength}
				placeholder={label}
				placeholderTextColor="rgba(255,255,255,0.35)"
				className="rounded-[14px] border border-white/20 bg-[#202026] px-[18px] py-4 text-[22px] font-semibold text-white"
			/>
		</View>
	);
}
