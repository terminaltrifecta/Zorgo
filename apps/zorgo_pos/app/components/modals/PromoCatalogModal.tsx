import { useMemo } from "react";
import { View, Text, ScrollView } from "react-native";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import { CartStore, PromotionStore } from "@zorgo/universal";
import { Promotion, OrderItem } from "@zorgo/universal/interfaces";
import {
	classifyPromotion,
	calculatePromoDiscount,
} from "@zorgo/universal/utils/priceUtils";
import { Check, Xmark } from "iconoir-react-native";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { openConfirmationModal } from "../ModalMounter";

export interface PromoCatalogModalProps {
	onSelect: (promo: Promotion | null) => void;
	currentPromoId?: number;
	hasActiveItemPromos?: boolean;
	itemContext?: { baseItemId: number; itemId: number; categoryId: number };
	/** Full working item — required for accurate discount filtering in item context. */
	workingItem?: OrderItem;
}

function formatDiscount(promo: Promotion): string {
	if (promo.promotion_type_id === 1) return `${promo.discount_value}% off`;
	return `$${(promo.discount_value / 100).toFixed(2)} off`;
}

function PromoRow({
	promo,
	isSelected,
	onPress,
}: {
	promo: Promotion;
	isSelected: boolean;
	onPress: () => void;
}) {
	return (
		<AnimatedButton
			className={`flex-row items-center gap-3 px-4 py-3 rounded-xl border-2 mb-2 ${
				isSelected ? "bg-white border-white" : "border-faintWhite"
			}`}
			onPress={onPress}>
			<View className="flex-1 gap-0.5">
				<Text
					className={`text-base font-semibold ${isSelected ? "text-black" : "text-white"}`}>
					{promo.name}
				</Text>
				<Text
					className={`text-sm ${isSelected ? "text-black/60" : "text-white/70"}`}>
					{formatDiscount(promo)}
				</Text>
			</View>
			{isSelected && (
				<Check width={16} height={16} color="black" strokeWidth={2.5} />
			)}
		</AnimatedButton>
	);
}

function SectionHeader({ label }: { label: string }) {
	return (
		<Text className="text-white/60 text-xs font-semibold uppercase tracking-widest mb-2 mt-4 px-1">
			{label}
		</Text>
	);
}

export default function PromoCatalogModal({
	onSelect,
	currentPromoId,
	hasActiveItemPromos = false,
	itemContext,
	workingItem,
}: PromoCatalogModalProps) {
	const close = useModalStore((s) => s.close);
	const goBack = useModalStore((s) => s.goBack);
	const allPromotions = PromotionStore((s) => s.allPromotions);
	const workingOrder = CartStore((s) => s.workingOrder);

	const now = useMemo(() => new Date(), []);

	const promotions = useMemo(
		() =>
			allPromotions.filter((promo) => {
				try {
					if (itemContext && workingItem) {
						return (
							calculatePromoDiscount(
								promo,
								{
									items: [workingItem],
									location_id: workingOrder.location_id,
									method_id: 3,
								} as any,
								now,
							) > 0
						);
					}
					return calculatePromoDiscount(promo, workingOrder, now) > 0;
				} catch {
					return false;
				}
			}),
		[allPromotions, itemContext, workingItem, workingOrder, now],
	);

	const privatePromos = promotions.filter(
		(p) => classifyPromotion(p) === "private",
	);
	const autoPromos = promotions.filter(
		(p) => classifyPromotion(p) !== "private",
	);

	const handleSelect = (promo: Promotion | null) => {
		// Order context: warn if item promos are active
		if (!itemContext && promo && hasActiveItemPromos) {
			openConfirmationModal({
				header: "Replace item promotions?",
				description:
					"Applying an order promotion will remove the individual item discounts currently applied.",
				confirm: {
					handle: () => {
						onSelect(promo);
						close();
					},
					text: "Apply",
				},
				reject: {
					handle: () => {
						goBack();
					},
					text: "No thanks",
				},
			});
			return;
		}

		// Item context: warn if an order promo is active
		if (itemContext && promo) {
			const activeOrderPromo = CartStore.getState().selectedPromotion;
			if (activeOrderPromo) {
				openConfirmationModal({
					header: "Replace order promotion?",
					description: `Applying this item promotion will remove "${activeOrderPromo.name}" from the order.`,
					confirm: {
						handle: () => {
							onSelect(promo);
							goBack();
						},
						text: "Apply",
					},
					reject: {
						handle: () => {
							goBack();
						},
						text: "No thanks",
					},
				});
				return;
			}
		}

		onSelect(promo);
		goBack();
	};

	const noPromoSelected = currentPromoId === undefined;

	return (
		<View className="flex-1 px-4 pt-4 pb-6">
			{/* Header */}
			<View className="flex-row items-center justify-between mb-2">
				<Text className="text-white text-lg font-bold">Select Promotion</Text>
				<AnimatedButton onPress={goBack} className="p-2">
					<Xmark
						color="rgba(255,255,255,0.7)"
						width={20}
						height={20}
						strokeWidth={2}
					/>
				</AnimatedButton>
			</View>

			<ScrollView showsVerticalScrollIndicator={false}>
				{/* No promotion / clear */}
				<AnimatedButton
					className={`flex-row items-center gap-3 px-4 py-3 rounded-xl mb-3 mt-1 ${
						noPromoSelected
							? "bg-white/10 border-2 border-white/20"
							: "border border-white/10"
					}`}
					onPress={() => handleSelect(null)}>
					<Text
						className={`text-sm font-medium flex-1 ${noPromoSelected ? "text-white/80" : "text-white/40"}`}>
						No promotion
					</Text>
					{noPromoSelected && (
						<Check
							width={14}
							height={14}
							color="rgba(255,255,255,0.6)"
							strokeWidth={2.5}
						/>
					)}
				</AnimatedButton>

				{privatePromos.length > 0 ? (
					<>
						<SectionHeader label="Private" />
						{privatePromos.map((promo) => (
							<PromoRow
								key={promo.id}
								promo={promo}
								isSelected={promo.id === currentPromoId}
								onPress={() => handleSelect(promo)}
							/>
						))}
					</>
				) : null}

				{autoPromos.length > 0 ? (
					<>
						<SectionHeader label="Automatic" />
						{autoPromos.map((promo) => (
							<PromoRow
								key={promo.id}
								promo={promo}
								isSelected={promo.id === currentPromoId}
								onPress={() => handleSelect(promo)}
							/>
						))}
					</>
				) : null}
			</ScrollView>
		</View>
	);
}
