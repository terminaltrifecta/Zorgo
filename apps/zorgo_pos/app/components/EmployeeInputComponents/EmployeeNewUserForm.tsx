import { Text, View } from "react-native";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { EmployeeTextField } from "./EmployeeTextField";

export function EmployeeNewUserForm({
	firstName,
	lastName,
	displayName,
	email,
	phoneNumber,
	error,
	onFirstNameChange,
	onLastNameChange,
	onDisplayNameChange,
	onEmailChange,
	onPhoneNumberChange,
	onCancel,
	onSetPin,
}: {
	firstName: string;
	lastName: string;
	displayName: string;
	email: string;
	phoneNumber: string;
	error?: string;
	onFirstNameChange: (value: string) => void;
	onLastNameChange: (value: string) => void;
	onDisplayNameChange: (value: string) => void;
	onEmailChange: (value: string) => void;
	onPhoneNumberChange: (value: string) => void;
	onCancel: () => void;
	onSetPin: () => void;
}) {
	return (
		<View className="gap-[18px]">
			<View className="mb-2 flex-row items-center justify-between">
				<Text className="text-center text-[30px] font-bold text-white">
					New user
				</Text>
				<AnimatedButton
					onPress={onCancel}
					className="rounded-xl border border-white/25 px-[18px] py-3"
				>
					<Text className="text-base font-bold text-white">Quit</Text>
				</AnimatedButton>
			</View>

			<EmployeeTextField
				label="First name"
				value={firstName}
				onChangeText={onFirstNameChange}
				autoCapitalize="words"
				autoComplete="given-name"
			/>
			<EmployeeTextField
				label="Last name"
				value={lastName}
				onChangeText={onLastNameChange}
				autoCapitalize="words"
				autoComplete="family-name"
			/>
			<EmployeeTextField
				label="Display name"
				value={displayName}
				onChangeText={onDisplayNameChange}
				autoCapitalize="words"
				autoComplete="name"
			/>
			<EmployeeTextField
				label="Email"
				value={email}
				onChangeText={onEmailChange}
				autoCapitalize="none"
				autoComplete="email"
				keyboardType="email-address"
			/>
			<EmployeeTextField
				label="Phone number"
				value={phoneNumber}
				onChangeText={onPhoneNumberChange}
				autoComplete="tel"
				keyboardType="phone-pad"
				maxLength={14}
			/>

			{error ? (
				<Text className="text-center text-lg font-semibold text-white/70">
					{error}
				</Text>
			) : null}

			<AnimatedButton
				className="mt-2 items-center rounded-[14px] bg-white py-[18px]"
				onPress={onSetPin}
			>
				<Text className="text-xl font-extrabold text-black">Set PIN</Text>
			</AnimatedButton>
		</View>
	);
}
