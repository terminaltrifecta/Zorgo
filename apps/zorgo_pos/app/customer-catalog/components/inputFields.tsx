import { formatPhone } from "@zorgo/universal/utils/receiptUtils";
import React, { createElement, useState } from "react";
import { View, Text, TextInput } from "react-native";

interface InputFieldsProps {
	nameInput: string;
	phoneInput: string;
	emailInput: string;
	onNameChange: (t: string) => void;
	onPhoneChange: (t: string) => void;
	onEmailChange: (t: string) => void;
	nameRef: React.RefObject<TextInput | null>;
	phoneRef: React.RefObject<TextInput | null>;
}

export default function InputFields({
	nameInput,
	phoneInput,
	emailInput,
	onNameChange,
	onPhoneChange,
	onEmailChange,
	nameRef,
	phoneRef,
}: InputFieldsProps) {
	const [phoneDisplay, setPhoneDisplay] = useState(formatPhone(phoneInput));

	return (
		<View className="flex-row gap-3">
			<View className="flex-1" style={{ flex: 2 }}>
				<Text className="text-white/50 text-xs font-semibold mb-1.5 uppercase tracking-wide">
					Name
				</Text>
				{createElement(TextInput, {
					ref: nameRef,
					value: nameInput,
					onChangeText: onNameChange,
					placeholder: "Jose Perez",
					placeholderTextColor: "rgba(255,255,255,0.25)",
					style: {
						backgroundColor: "rgba(255,255,255,0.15)",
						borderWidth: 1,
						borderColor: "rgba(255,255,255,0.15)",
						borderRadius: 12,
						padding: 14,
						color: "#ffffff",
						fontSize: 16,
					},
				})}
			</View>
			<View className="flex-1">
				<Text className="text-white/50 text-xs font-semibold mb-1.5 uppercase tracking-wide">
					Phone Number
				</Text>
				{createElement(TextInput, {
					ref: phoneRef,
					// autoFocus reliably raises the soft keyboard once the view is
					// laid out; a manual focus() on mount races the screen transition
					// on Android and the IME request gets dropped.
					autoFocus: true,
					value: phoneDisplay,
					onChangeText: (text: string) => {
						const unformatted = text.replace(/\D/g, "");
						onPhoneChange(unformatted);
						setPhoneDisplay(formatPhone(unformatted));
					},
					placeholder: "(555) 123-4446",
					placeholderTextColor: "rgba(255,255,255,0.25)",
					keyboardType: "phone-pad",
					style: {
						backgroundColor: "rgba(255,255,255,0.15)",
						borderWidth: 1,
						borderColor: "rgba(255,255,255,0.15)",
						borderRadius: 12,
						padding: 14,
						color: "#ffffff",
						fontSize: 16,
					},
				})}
			</View>
			<View className="flex-1">
				<Text className="text-white/50 text-xs font-semibold mb-1.5 uppercase tracking-wide">
					Email
				</Text>
				<TextInput
					value={emailInput}
					onChangeText={onEmailChange}
					placeholder="name@email.com"
					placeholderTextColor="rgba(255,255,255,0.25)"
					keyboardType="email-address"
					autoCapitalize="none"
					className="bg-faintWhite border border-faintWhite rounded-xl p-3.5 text-white text-base"
				/>
			</View>
		</View>
	);
}
