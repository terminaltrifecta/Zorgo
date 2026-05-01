import { Text, View } from "react-native";
import { NumericInputPad } from "@zorgo/native/components";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";

export function EmployeePinKeypad({
	title,
	message,
	keypadKey,
	maxLength,
	showNewUserButton,
	onPinSubmit,
	onNewUser,
	onQuit,
}: {
	title: string;
	message?: string;
	keypadKey: string;
	maxLength: number;
	showNewUserButton: boolean;
	onPinSubmit: (pin: string) => void;
	onNewUser: () => void;
	onQuit?: () => void;
}) {
	return (
		<View className="w-full flex-col items-center justify-center gap-8 p-8">
			<View className="w-full max-w-[720px] items-center gap-3">
				<Text className="w-full text-center text-[30px] font-bold text-white">
					{title}
				</Text>
				<NumericInputPad
					key={keypadKey}
					type="passcode"
					theme="dark"
					maxLength={maxLength}
					onSuccess={onPinSubmit}
				/>
				{message ? (
					<Text className="w-full px-4 text-center text-lg font-semibold text-white/70">
						{message}
					</Text>
				) : null}
			</View>

			{(showNewUserButton || onQuit) && (
				<View className="flex-row items-center justify-center gap-4">
					{onQuit ? (
						<AnimatedButton
							className="rounded-[14px] border border-white/25 px-[26px] py-[18px]"
							onPress={onQuit}
						>
							<Text className="text-xl font-extrabold text-white">Quit</Text>
						</AnimatedButton>
					) : null}
					{showNewUserButton ? (
						<AnimatedButton
							className="rounded-[14px] bg-white px-[26px] py-[18px]"
							onPress={onNewUser}
						>
							<Text className="text-xl font-extrabold text-black">New user</Text>
						</AnimatedButton>
					) : null}
				</View>
			)}
		</View>
	);
}
