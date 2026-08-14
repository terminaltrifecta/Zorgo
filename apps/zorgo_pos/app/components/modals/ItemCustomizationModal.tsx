import React, { useEffect, useMemo, useRef } from "react";
import { View, Text, StyleSheet, TextInput, ScrollView } from "react-native";
import * as Haptics from "expo-haptics";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import { CartStore, PromotionStore } from "@zorgo/universal";
import OptionButton from "./_components/OptionButton";
import {
	NavArrowDownSolid,
	NavArrowRight,
	NavArrowUpSolid,
	TrashSolid,
} from "iconoir-react-native";
import {
	ItemVariant,
	OrderItem,
	Rule,
	RuleComponent,
	RuleItem,
	Promotion,
	MenuItem,
} from "@zorgo/universal/interfaces";
import { twMerge } from "tailwind-merge";
import { KeyboardAwareScreen } from "../EmployeeInputComponents/KeyboardAwareScreen";
import { openPromoCatalogModal } from "../ModalMounter";
import {
	calculateItemPrice,
	calculatePromoDiscount,
	createOrderItemFromVariant,
	getRuleProgress,
	toggleRuleSelection,
	toggleOrderItemComponent,
} from "@zorgo/universal/utils";

interface ItemCustomizationModalProps {
	item: MenuItem;
	edit?: { item: OrderItem; index: number };
}

interface WorkingData {
	workingItem: OrderItem | null;
}

const CUSTOMIZATION_FOOTER_HEIGHT = 112;
const CUSTOMIZATION_HEADER_HEIGHT = 72;

/** Matches KeyboardAwareScreen's contentContainer paddingTop, so scrolled-to sections clear the top edge. */
const SCROLL_TOP_INSET = 32;

/**
 * Sections split into two tiers: `required` ones block checkout and carry full weight,
 * optional ones step down so the eye can skip them.
 */
function Section({
	title,
	required = true,
	children,
}: {
	title: string;
	required?: boolean;
	children: React.ReactNode;
}) {
	return (
		<View style={styles.section}>
			<Text
				className={twMerge(
					"text-white font-semibold",
					required ? "text-2xl" : "text-xl opacity-70",
				)}
			>
				{title}
			</Text>
			{children}
		</View>
	);
}

export default function ItemCustomizationModal({
	item,
	edit,
}: ItemCustomizationModalProps) {
	const addItem = CartStore((s) => s.addItem);
	const updateItem = CartStore((s) => s.updateItem);
	const removeItem = CartStore((s) => s.removeItem);
	const cart = CartStore((s) => s.workingOrder);

	const close = useModalStore((s) => s.close);
	const setWorkingData = useModalStore((s) => s.setWorkingData);
	const workingItem = useModalStore(
		(s) =>
			(s.stack[s.stack.length - 1]?.workingData as WorkingData)?.workingItem ??
			null,
	);

	const allPromotions = PromotionStore((s) => s.allPromotions);

	const scrollRef = useRef<ScrollView>(null);
	const ruleOffsets = useRef<Record<number, number>>({});

	const variants = item.variants;

	const variantId =
		edit?.item.item_id ?? workingItem?.item_id ?? variants[0]?.item_id ?? null;
	const variant = variantId
		? variants.find((v) => v.item_id === variantId)
		: null;

	useEffect(() => {
		if (workingItem) return;
		if (!variant) return;
		setWorkingData({
			workingItem: edit ? edit.item : createOrderItemFromVariant(variant, item),
		} satisfies WorkingData);
	}, [variant, setWorkingData]);

	const handleVariantChange = (nextVariant: ItemVariant) => {
		const next = createOrderItemFromVariant(nextVariant, item);
		if (workingItem) {
			next.quantity = workingItem.quantity;
			next.comments = workingItem.comments;
		}
		setWorkingData({ workingItem: next });
	};

	const displayedPromo = useMemo(() => {
		if (!workingItem?.applied_promo_id) return null;
		const promo = allPromotions.find(
			(p) => p.id === workingItem.applied_promo_id,
		);
		if (!promo) return null;
		const mockOrder = { ...cart, items: [workingItem] };
		const discount = calculatePromoDiscount(promo, mockOrder, new Date());
		return discount > 0 ? { promotion: promo, discount } : null;
	}, [workingItem?.applied_promo_id, allPromotions, cart]);

	const itemPrice = workingItem ? calculateItemPrice(workingItem) : 0;
	const discountAmount = displayedPromo?.discount ?? 0;

	const rules = variant?.rules ?? [];
	const unsatisfiedIndex = workingItem
		? rules.findIndex((rule) => !getRuleProgress(workingItem, rule).satisfied)
		: -1;
	const unsatisfiedRule = unsatisfiedIndex < 0 ? null : rules[unsatisfiedIndex];
	const isValid = !!variant && !!workingItem && !unsatisfiedRule;

	const handleRuleSelection = (
		rule: Rule,
		option: RuleComponent | RuleItem,
		type: "component" | "item",
	) => {
		if (!workingItem) return;
		setWorkingData({
			workingItem: toggleRuleSelection(workingItem, rule, option, type),
		});
	};

	function handlePromoSelect(promo: Promotion | null) {
		const { stack: liveStack, setWorkingData: liveSet } =
			useModalStore.getState();
		const ruleIdx = liveStack.findIndex(
			(m) => m.type === "ITEM_CUSTOMIZATION_MODAL",
		);
		if (ruleIdx < 0) return;
		const depth = liveStack.length - 1 - ruleIdx;
		const parentItem = (liveStack[ruleIdx]?.workingData as WorkingData)
			?.workingItem;
		if (!parentItem) return;
		liveSet(
			{
				workingItem: promo
					? { ...parentItem, applied_promo_id: promo.id }
					: { ...parentItem, applied_promo_id: undefined },
			},
			depth,
		);
	}

	const handleAddToCart = () => {
		if (!workingItem) return;

		// Never a dead press: an incomplete item reveals what is missing instead.
		if (unsatisfiedRule) {
			Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
			const y = ruleOffsets.current[unsatisfiedIndex];
			if (y != null) {
				scrollRef.current?.scrollTo({
					y: Math.max(y - SCROLL_TOP_INSET, 0),
					animated: true,
				});
			}
			return;
		}

		const promoOverride = workingItem.applied_promo_id
			? allPromotions.find((p) => p.id === workingItem.applied_promo_id)
			: undefined;
		Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
		close();
		if (edit) {
			updateItem(workingItem, edit.index, promoOverride);
		} else {
			addItem(workingItem, promoOverride);
		}
	};

	const handleDeleteFromCart = () => {
		if (!edit) return;
		removeItem(edit.index);
		close();
	};

	if (!workingItem) return null;

	return (
		<View style={styles.container}>
			{/* Item identity stays pinned — it is context, not content. */}
			<View style={styles.header}>
				<Text className="text-white text-3xl font-bold">{item.name}</Text>
			</View>

			<View style={styles.scroll}>
				<KeyboardAwareScreen
					scrollRef={scrollRef}
					spaceHeight={CUSTOMIZATION_FOOTER_HEIGHT + CUSTOMIZATION_HEADER_HEIGHT}
					centerWhenKeyboardHidden={false}>
					{variants.length > 1 && (
						<Section title="Select a variant">
							<View style={styles.grid}>
								{variants.map((v) => (
									<OptionButton
										key={v.item_id}
										type="variant"
										variant={v}
										toggled={v.item_id === variant?.item_id}
										onPress={() => handleVariantChange(v)}
									/>
								))}
							</View>
						</Section>
					)}

					{rules.map((rule: Rule, ruleIndex: number) => {
						const ruleSelection = workingItem.selections?.find(
							(s) => s.rule_id === rule.rule_id,
						);
						const { satisfied, locked, message } = getRuleProgress(
							workingItem,
							rule,
						);

						return (
							<View
								key={rule.rule_id ?? ruleIndex}
								onLayout={(e) => {
									ruleOffsets.current[ruleIndex] = e.nativeEvent.layout.y;
								}}
							>
								<Section title={rule.group_name}>
									<Text
										className={twMerge(
											"text-base",
											satisfied ? "text-green-500" : "text-red-400",
										)}>
										{message}
									</Text>

									<View style={styles.grid}>
										{(rule.components ?? []).map((comp) => {
											const sel = ruleSelection?.selections.find(
												(s) =>
													s.id === comp.component_id && s.type === "component",
											);
											return (
												<OptionButton
													key={`comp-${comp.component_id}`}
													toggled={!!sel}
													type="ruleComponent"
													disabled={!sel && locked}
													onPress={() =>
														handleRuleSelection(rule, comp, "component")
													}
													ruleComponent={comp}
												/>
											);
										})}
										{(rule.items ?? []).map((ruleItem) => {
											const sel = ruleSelection?.selections.find(
												(s) => s.id === ruleItem.item_id && s.type === "item",
											);
											return (
												<OptionButton
													key={`item-${ruleItem.item_id}`}
													toggled={!!sel}
													type="ruleItem"
													disabled={!sel && locked}
													onPress={() =>
														handleRuleSelection(rule, ruleItem, "item")
													}
													ruleItem={ruleItem}
												/>
											);
										})}
									</View>
								</Section>
							</View>
						);
					})}

					{(variant?.components ?? []).length > 0 && (
						<Section title="Default Ingredients" required={false}>
							<View style={styles.grid}>
								{(workingItem.components ?? []).map((comp) => {
									const original = variant?.components?.find(
										(c) => c.id === comp.id,
									);
									const isActive = comp.quantity_servings > 0;
									return (
										<OptionButton
											key={`default-${comp.id}`}
											toggled={isActive}
											type="component"
											onPress={() =>
												setWorkingData({
													workingItem: toggleOrderItemComponent(
														workingItem,
														comp.id,
														original?.servings_per_item ?? 1,
													),
												})
											}
											orderComponent={comp}
											showRemoved={!isActive}
										/>
									);
								})}
							</View>
						</Section>
					)}

					<Section title="Special Instructions" required={false}>
						<TextInput
							className="rounded-xl p-4 text-xl bg-primaryBg text-white border-2 border-faintWhite mt-4 min-h-24"
							placeholder="Any comments for the kitchen?"
							placeholderTextColor="rgba(255,255,255,0.5)"
							value={workingItem.comments || ""}
							onChangeText={(t) =>
								setWorkingData({ workingItem: { ...workingItem, comments: t } })
							}
							multiline
							textAlignVertical="top"
						/>
					</Section>

					<Section title="Promotion" required={false}>
						<AnimatedButton
							className={twMerge(
								"flex-row items-center gap-3 p-4 rounded-xl border-2 mt-4",
								displayedPromo
									? "bg-primary border-primary"
									: "bg-primaryBg border-faintWhite",
							)}
							onPress={() =>
								openPromoCatalogModal({
									currentPromoId: displayedPromo?.promotion.id,
									itemContext: {
										baseItemId: workingItem.base_item_id,
										itemId: workingItem.item_id,
										categoryId: workingItem.category_id,
									},
									workingItem,
									onSelect: handlePromoSelect,
								})
							}>
							<Text
								className={twMerge(
									"text-xl flex-1",
									displayedPromo
										? "text-primaryText font-semibold"
										: "text-white opacity-60",
								)}>
								{displayedPromo
									? displayedPromo.promotion.name
									: "No promotion"}
							</Text>
							<NavArrowRight
								width={20}
								height={20}
								color={
									displayedPromo ? "rgba(0,0,0,0.4)" : "rgba(255,255,255,0.3)"
								}
								strokeWidth={2}
							/>
						</AnimatedButton>
					</Section>
				</KeyboardAwareScreen>
			</View>

			{/* Footer */}
			<View
				className="bg-darkerBg px-4 border-t border-faintWhite"
				style={{ height: CUSTOMIZATION_FOOTER_HEIGHT }}>
				<View className="flex-row gap-4 items-center flex-1 justify-end">
					<Incrementer
						workingItem={workingItem}
						setWorkingItem={(next) => setWorkingData({ workingItem: next })}
						onDelete={edit != null ? handleDeleteFromCart : undefined}
					/>

					<AnimatedButton
						className={twMerge(
							"rounded-xl px-6 py-3 border-2 border-faintWhite flex-row items-center gap-3",
							isValid ? "bg-primary" : "bg-primaryBg",
						)}
						onPress={handleAddToCart}
						style={{ elevation: 10 }}>
						{isValid ? (
							<>
								<Text className="text-white text-xl font-semibold">
									{edit ? "Update" : "Add to Cart"}
								</Text>
								<Text className="text-white text-3xl font-semibold">
									${((itemPrice - discountAmount) / 100).toFixed(2)}
								</Text>
								{discountAmount > 0 ? (
									<Text
										className="text-white text-base font-semibold opacity-60"
										style={{ textDecorationLine: "line-through" }}>
										${(itemPrice / 100).toFixed(2)}
									</Text>
								) : null}
							</>
						) : (
							<Text className="text-white text-xl font-semibold opacity-70">
								Missing: {unsatisfiedRule?.group_name}
							</Text>
						)}
					</AnimatedButton>
				</View>
			</View>
		</View>
	);
}

const Incrementer = ({
	workingItem,
	setWorkingItem,
	onDelete,
}: {
	workingItem: OrderItem;
	setWorkingItem: (item: OrderItem) => void;
	onDelete?: () => void;
}) => {
	const canDecrement = workingItem.quantity > 1 || onDelete != null;

	return (
		<View
			className="flex-row items-center gap-4 border-2 border-faintWhite rounded-xl p-4 py-2 bg-darkerBg"
			style={{ elevation: 10 }}>
			<AnimatedButton
				className="px-2"
				disabled={!canDecrement}
				onPress={() => {
					const next = workingItem.quantity - 1;
					if (next <= 0) {
						onDelete?.();
						return;
					}
					Haptics.selectionAsync();
					setWorkingItem({ ...workingItem, quantity: next });
				}}>
				{workingItem.quantity <= 1 && onDelete ? (
					<TrashSolid color="rgba(255,255,255,0.75)" width={30} height={30} />
				) : (
					<NavArrowDownSolid
						color="rgba(255,255,255,0.75)"
						width={30}
						height={30}
					/>
				)}
			</AnimatedButton>

			<Text className="text-white text-2xl font-semibold">
				{workingItem.quantity}
			</Text>

			<AnimatedButton
				className="px-2"
				onPress={() => {
					Haptics.selectionAsync();
					setWorkingItem({
						...workingItem,
						quantity: workingItem.quantity + 1,
					});
				}}>
				<NavArrowUpSolid
					color="rgba(255,255,255,0.75)"
					width={30}
					height={30}
				/>
			</AnimatedButton>
		</View>
	);
};

const styles = StyleSheet.create({
	container: { flex: 1 },

	header: {
		height: CUSTOMIZATION_HEADER_HEIGHT,
		justifyContent: "flex-end",
		paddingBottom: 8,
		paddingLeft: 32,
		paddingRight: 64, // clears the absolutely-positioned close button
	},

	scroll: { flex: 1 },

	section: { marginBottom: 40 },

	grid: { flexDirection: "row", flexWrap: "wrap", marginTop: 12, marginHorizontal: -8 },
});
