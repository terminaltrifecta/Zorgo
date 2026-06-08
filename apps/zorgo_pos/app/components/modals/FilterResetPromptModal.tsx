import { useEffect, useRef, useState } from "react";
import { View, Text } from "react-native";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";

interface Props {
	onDismiss: () => void;
	onReset: () => void;
}

export default function FilterResetPromptModal({ onDismiss, onReset }: Props) {
	const close = useModalStore((state) => state.close);
	const [seconds, setSeconds] = useState(10);
	const intervalRef = useRef<ReturnType<typeof setInterval>>(null);

	const clearCountdown = () => {
		if (intervalRef.current) clearInterval(intervalRef.current);
	};

	useEffect(() => {
		intervalRef.current = setInterval(() => {
			setSeconds((s) => s - 1);
		}, 1000);
		return clearCountdown;
	}, []);

	useEffect(() => {
		if (seconds <= 0) {
			clearCountdown();
			onReset();
			close();
		}
	}, [seconds]);

	const handleDismiss = () => {
		clearCountdown();
		close();
		onDismiss();
	};

	const handleReset = () => {
		clearCountdown();
		onReset();
		close();
	};

	return (
		<View className="p-6 gap-5">
			<View className="gap-1.5">
				<Text className="text-white text-xl font-bold">Go back to the default view?</Text>
				<Text className="text-white/80 text-base font-medium">
					We will send you back automatically in{" "}
					<Text className="font-bold text-white">{seconds}</Text> seconds.
				</Text>
			</View>

			<View className="flex-row gap-3">
				<View className="flex-1">
					<AnimatedButton
						className="rounded-xl border-2 border-faintWhite items-center py-4"
						onPress={handleDismiss}>
						<Text className="font-semibold text-white/70 text-base">Dismiss</Text>
					</AnimatedButton>
				</View>
				<View className="flex-1">
					<AnimatedButton
						className="rounded-xl py-4 items-center bg-primary"
						onPress={handleReset}>
						<Text className="text-base font-semibold text-primaryText">Reset</Text>
					</AnimatedButton>
				</View>
			</View>
		</View>
	);
}
