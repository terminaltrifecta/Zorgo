import { useEffect, useRef } from "react";
import { Pressable, Text, View } from "react-native";
import { CartStore, calculatePromoDiscount } from "@zorgo/universal";
import type { Promotion } from "@zorgo/universal/interfaces";
import { useModalStore } from "@zorgo/universal/store/ModalStore";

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
			// BackButton / stack close without explicit action — treat like dismiss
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
		<View className="flex-1 justify-center items-center gap-6 px-6">
			<Text className="text-3xl text-white font-semibold text-center">
				Better offer available
			</Text>
			<View className="gap-2 items-center">
				<Text className="text-2xl text-white font-medium text-center">
					{promotion.name}
				</Text>
				{promotion.description ? (
					<Text className="text-lg text-white/80 text-center">
						{promotion.description}
					</Text>
				) : null}
				{savingsCents > 0 ? (
					<Text className="text-xl text-white/90 text-center mt-2">
						Save {fmtCents(savingsCents)} on this order
					</Text>
				) : null}
				{current ? (
					<Text className="text-base text-white/60 text-center mt-1">
						Replaces: {current.name}
					</Text>
				) : null}
			</View>
			<View className="w-full max-w-md gap-4 mt-4">
				<Pressable
					onPress={handleApply}
					className="rounded-2xl bg-white py-5 items-center"
				>
					<Text className="text-xl font-semibold text-primaryBg">
						Apply promotion
					</Text>
				</Pressable>
				<Pressable
					onPress={handleDismiss}
					className="rounded-2xl border-2 border-faintWhite py-5 items-center"
				>
					<Text className="text-xl font-semibold text-white">No thanks</Text>
				</Pressable>
			</View>
		</View>
	);
}
