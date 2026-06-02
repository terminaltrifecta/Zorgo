import React from "react";
import {
	View,
	Text,
	TextInput,
	KeyboardAvoidingView,
	Platform,
} from "react-native";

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
	return (
		<KeyboardAvoidingView
			behavior={Platform.OS === "ios" ? "padding" : "height"}>
			<View className="flex-row gap-3">
				<View className="flex-1" style={{ flex: 2 }}>
					<Text className="text-white/50 text-xs font-semibold mb-1.5 uppercase tracking-wide">
						Name
					</Text>
					<TextInput
						ref={nameRef}
						value={nameInput}
						onChangeText={onNameChange}
						placeholder="Jose Perez"
						placeholderTextColor="rgba(255,255,255,0.25)"
						className="bg-faintWhite border border-faintWhite rounded-xl p-3.5 text-white text-base"
					/>
				</View>
				<View className="flex-1">
					<Text className="text-white/50 text-xs font-semibold mb-1.5 uppercase tracking-wide">
						Phone Number
					</Text>
					<TextInput
						ref={phoneRef}
						value={phoneInput}
						onChangeText={onPhoneChange}
						placeholder="(555) 000-0000"
						placeholderTextColor="rgba(255,255,255,0.25)"
						keyboardType="phone-pad"
						className="bg-faintWhite border border-faintWhite rounded-xl p-3.5 text-white text-base"
					/>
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
		</KeyboardAvoidingView>
	);
}
