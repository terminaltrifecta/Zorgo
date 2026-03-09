import React, { useEffect, useState } from "react";
import { Text, View, TouchableOpacity } from "react-native";
import { useRouter, usePathname } from "expo-router";
import { CartStore } from "@zorgo";
import { SessionStore } from "@zorgo/native/store";

export default function InactivityModal({
	lastInteraction,
}: {
	lastInteraction: { current: number };
}) {
	const [isVisible, setIsVisible] = useState(false);
	const [timeLeft, setTimeLeft] = useState(10);
	const router = useRouter();
	const pathname = usePathname();

	const secondsUntilPopup = 60;
	const secondsUntilRestart = 10;

	useEffect(() => {
		const timer = setInterval(() => {
			// Do not activate on main page
			if (pathname === "/") {
				if (isVisible) setIsVisible(false);
				return;
			}

			const now = Date.now();
			const timeSinceInteraction = now - lastInteraction.current;

			if (!isVisible) {
				if (timeSinceInteraction > secondsUntilPopup * 1000) {
					setIsVisible(true);
					setTimeLeft(secondsUntilRestart);
				}
			} else {
				setTimeLeft((prev) => prev - 1);
			}
		}, 1000);

		return () => clearInterval(timer);
	}, [pathname, isVisible, lastInteraction]);

	useEffect(() => {
		if (isVisible && timeLeft <= 0) {
			handleRestart();
		}
	}, [isVisible, timeLeft]);

	function handleRestart() {
		setIsVisible(false);
		lastInteraction.current = Date.now();
		CartStore.getState().resetOrder();
		SessionStore.getState().resetSession();
		router.replace("/");
	};

	function handleContinue() {
		setIsVisible(false);
		lastInteraction.current = Date.now();
	};

	if (!isVisible) return null;

	return (
		<View className="absolute top-0 bottom-0 left-0 right-0 bg-black/50 justify-center items-center z-50">
			<View className="bg-white p-8 rounded-xl items-center w-2/3 max-w-xl">
				<Text className="text-3xl font-bold mb-4 text-center">
					Are you still there?
				</Text>
				<Text className="text-xl text-gray-500 mb-8 text-center">
					Will automatically restart in {timeLeft}...
				</Text>

				<View className="flex-row gap-4 w-full justify-center">
					<TouchableOpacity
						onPress={handleRestart}
						className="bg-background px-8 py-4 rounded-lg flex-1 items-center"
					>
						<Text className="text-lg font-semibold text-backgroundText">Restart</Text>
					</TouchableOpacity>

					<TouchableOpacity
						onPress={handleContinue}
						className="bg-primary px-8 py-4 rounded-lg flex-1 items-center"
					>
						<Text className="text-lg font-semibold text-primaryText">Yes</Text>
					</TouchableOpacity>
				</View>
			</View>
		</View>
	);
}