import { ActivityIndicator, Switch, Text, View } from "react-native";
import { twMerge } from "tailwind-merge";

export default function SwitchRow({
	label,
	description,
	value,
	onValueChange,
	pending,
	className,
}: {
	label: string;
	description?: string;
	value: boolean;
	onValueChange: (value: boolean) => void;
	/** Swaps the switch for a spinner while a save is in flight. */
	pending?: boolean;
	className?: string;
}) {
	return (
		<View className={twMerge("p-4 flex-row items-center justify-between gap-4", className)}>
			<View className="flex-1 gap-1">
				<Text className="text-xl font-semibold text-white">{label}</Text>
				{!!description && (
					<Text className="text-base text-white opacity-60">{description}</Text>
				)}
			</View>
			{pending ? (
				<ActivityIndicator color="white" />
			) : (
				<Switch value={value} onValueChange={onValueChange} />
			)}
		</View>
	);
}
