import { useState } from "react";
import { View, Text, Pressable } from "react-native";
import { twMerge } from "tailwind-merge";
import useCartStore from "@zorgo/universal/store/CartStore";
import { openCustomAmountModal } from "../../components/ModalMounter";

interface TipSelectionProps {
	subtotal: number; // in cents
}

export default function TipSelection({ subtotal }: TipSelectionProps) {
	const [tipPercent, setTipPercent] = useState(-1);
	const setTip = useCartStore((state) => state.setTip);

	// Convert subtotal from cents to dollars for display
	const subtotalDollars = subtotal / 100;

	const handleCustomTip = (tipAmount: number) => {
		const tipAmountCents = Math.round(tipAmount * 100);
		const percent = tipAmount / subtotalDollars;
		setTipPercent(percent);
		setTip(tipAmountCents);
	};

	const confirmTip = (percent: number, tipAmountCents?: number) => {
		setTipPercent(percent);
		// Calculate tip amount in cents if not provided
		const tipCents = tipAmountCents ?? Math.round(subtotal * percent);
		setTip(tipCents);
	};

	const tipOptions = [
		{ percent: 0.2, label: "20%" },
		{ percent: 0.15, label: "15%" },
		{ percent: 0.1, label: "10%" },
	];

	return (
		<>
			<Text className="text-xl text-center my-2.5 text-[rgba(75,75,100,0.5)]">
				Choose an amount to tip.
			</Text>
			<View className="w-3/5 mx-auto flex-row">
				{tipOptions.map((option) => (
					<Pressable
						key={option.percent}
						onPress={() => confirmTip(option.percent)}
						className={twMerge(
							"flex-1 p-4 rounded-[18px] justify-center mx-[5px]",
							tipPercent === option.percent
								? "bg-[rgb(75,75,100)]"
								: "bg-[#EBEBEB]",
						)}>
						<Text
							className={twMerge(
								"text-center text-base font-semibold",
								tipPercent === option.percent
									? "text-white"
									: "text-[rgb(75,75,100)]",
							)}>
							{option.label}
						</Text>
						<Text
							className={twMerge(
								"text-center text-base font-semibold opacity-50",
								tipPercent === option.percent
									? "text-white"
									: "text-[rgb(75,75,100)]",
							)}>
							${(subtotalDollars * option.percent).toFixed(2)}
						</Text>
					</Pressable>
				))}

				<Pressable
					onPress={() =>
						openCustomAmountModal(handleCustomTip, "Enter tip amount...")
					}
					className={twMerge(
						"flex-1 p-4 rounded-[18px] justify-center mx-[5px]",
						![0.2, 0.15, 0.1, -1, 0].includes(tipPercent)
							? "bg-[rgb(75,75,100)]"
							: "bg-[#EBEBEB]",
					)}>
					<Text
						className={twMerge(
							"text-center text-base font-semibold",
							![0.2, 0.15, 0.1, -1, 0].includes(tipPercent)
								? "text-white"
								: "text-[rgb(75,75,100)]",
						)}>
						Custom
					</Text>
					{![0.2, 0.15, 0.1, -1, 0].includes(tipPercent) && (
						<Text className="text-center text-base font-semibold text-white opacity-50">
							${(subtotalDollars * tipPercent).toFixed(2)}
						</Text>
					)}
				</Pressable>

				<Pressable
					onPress={() => confirmTip(0)}
					className={twMerge(
						"flex-1 p-4 rounded-[18px] justify-center mx-[5px]",
						tipPercent === 0 ? "bg-[rgb(75,75,100)]" : "bg-[#EBEBEB]",
					)}>
					<Text
						className={twMerge(
							"text-center text-base font-semibold",
							tipPercent === 0 ? "text-white" : "text-[rgb(75,75,100)]",
						)}>
						No tip
					</Text>
				</Pressable>
			</View>
		</>
	);
}
