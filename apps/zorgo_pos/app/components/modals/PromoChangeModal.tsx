import { useEffect, useRef } from "react";
import { Text, View } from "react-native";
import { CartStore, calculatePromoDiscount } from "@zorgo/universal";
import type { Promotion } from "@zorgo/universal/interfaces";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";

function fmtCents(cents: number) {
	return `$${(cents / 100).toFixed(2)}`;
}

interface PromoChangeModalProps {
	promotion: Promotion;
}

export default function PromoChangeModal({ promotion }: PromoChangeModalProps) {
	const close = useModalStore((state) => state.close);
	const exitKind = useRef<"apply" | "dismiss" | null>(null);
	const savingsCents = calculatePromoDiscount(
		promotion,
		CartStore.getState().workingOrder,
		new Date(),
	);
	const current = CartStore.getState().selectedPromotion;

	useEffect(() => {
		return () => {
			if (exitKind.current === null && promotion.id != null) {
				CartStore.getState().dismissPromo(promotion.id);
			}
		};
	}, [promotion.id]);

	const handleApply = () => {
		exitKind.current = "apply";
		CartStore.getState().applyOrderPromotion(promotion);
		close();
	};

	const handleDismiss = () => {
		exitKind.current = "dismiss";
		if (promotion.id != null) {
			CartStore.getState().dismissPromo(promotion.id);
		}
		close();
	};

	return (
		<View className="flex-1 justify-center items-center px-6">
			<View className="w-full max-w-md bg-lighterBg rounded-2xl border-2 border-faintWhite p-8 gap-6" style={{ elevation: 10 }}>
				<View className="gap-2 items-center">
					<Text className="text-3xl text-white font-semibold text-center">
						Better offer available
					</Text>
					<Text className="text-2xl text-white font-medium text-center mt-1">
						{promotion.name}
					</Text>
					{promotion.description ? (
						<Text className="text-base text-white/70 text-center">
							{promotion.description}
						</Text>
					) : null}
					{savingsCents > 0 ? (
						<View className="bg-primaryBg rounded-xl px-5 py-2 border-2 border-faintWhite mt-2">
							<Text className="text-xl font-bold text-white text-center">
								Save {fmtCents(savingsCents)}
							</Text>
						</View>
					) : null}
					{current ? (
						<Text className="text-sm text-white/50 text-center mt-1">
							Replaces: {current.name}
						</Text>
					) : null}
				</View>

				<View className="gap-3 mt-2">
					<AnimatedButton
						className="bg-primary rounded-xl py-4 border-2 border-faintWhite items-center"
						onPress={handleApply}
					>
						<Text className="text-xl font-semibold text-primaryText">
							Apply promotion
						</Text>
					</AnimatedButton>
					<AnimatedButton
						className="bg-primaryBg rounded-xl py-4 border-2 border-faintWhite items-center"
						onPress={handleDismiss}
					>
						<Text className="text-xl font-semibold text-white">No thanks</Text>
					</AnimatedButton>
				</View>
			</View>
		</View>
	);
}
