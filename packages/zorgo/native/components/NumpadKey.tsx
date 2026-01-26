import { View, Text } from "react-native";
import { Check, Xmark } from "iconoir-react-native";
import AnimatedButton from "./AnimatedButton";
import { BrandingStore } from "../../universal";

interface NumpadKeyProps {
	digit?: number;
	type?: "backspace" | "submit";
	disabled?: boolean;
	onPress: () => void;
}

const SIZE = 80;

export default function NumpadKey({
	digit,
	type,
	disabled,
	onPress,
}: NumpadKeyProps) {
	
	const branding = BrandingStore((state) => state.branding);
	
	// Backspace key
	if (type === "backspace") {
		return (
			<AnimatedButton onPress={onPress}>
				<View className="rounded-xl overflow-hidden">
					<View
						style={{
							justifyContent: "center",
							alignItems: "center",
							width: SIZE,
							height: SIZE,
						}}>
						<Xmark width={50} height={50} color="rgb(75,75,100)" strokeWidth={2} />
					</View>
				</View>
			</AnimatedButton>
		);
	}

	// Submit key
	if (type === "submit") {
		const handlePress = disabled ? () => {} : onPress;
		return (
			<AnimatedButton onPress={handlePress}>
				<View className="rounded-xl overflow-hidden">
					<View
						className={disabled ? "" : "bg-primary"}
						style={{
							justifyContent: "center",
							alignItems: "center",
							width: SIZE,
							height: SIZE,
						}}>
						<Check
							width={30}
							height={30}
							color={branding?.primary_text}
							strokeWidth={2.5}
						/>
					</View>
				</View>
			</AnimatedButton>
		);
	}

	// Digit key (0-9)
	return (
		<AnimatedButton onPress={onPress}>
			<View className="rounded-xl overflow-hidden">
				<View
					style={{
						justifyContent: "center",
						alignItems: "center",
						backgroundColor: "rgb(235,235,235)",
						width: SIZE,
						height: SIZE,
					}}>
					<Text className="text-fontColor text-[30px] font-[600]">{digit}</Text>
				</View>
			</View>
		</AnimatedButton>
	);
}
