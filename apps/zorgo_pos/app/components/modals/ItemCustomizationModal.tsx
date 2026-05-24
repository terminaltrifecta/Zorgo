import React, { useEffect, useMemo } from "react";
import { View, Text, StyleSheet, TextInput, Pressable } from "react-native";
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
import { VariantPriceLabel } from "../VariantPriceLabel";
import { openPromoCatalogModal } from "../ModalMounter";
import {
	calculateItemPrice,
	calculatePromoDiscount,
	createOrderItemFromVariant,
	isOrderItemValid,
	getRuleSelectionMessage,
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

	const isValid =
		!!variant && !!workingItem && isOrderItemValid(workingItem, variant);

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
		if (!workingItem || !isValid) return;
		const promoOverride = workingItem.applied_promo_id
			? allPromotions.find((p) => p.id === workingItem.applied_promo_id)
			: undefined;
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
			{/* Content */}
			<View style={styles.scroll}>
				<KeyboardAwareScreen
					spaceHeight={CUSTOMIZATION_FOOTER_HEIGHT}
					centerWhenKeyboardHidden={false}>
					{/* Item name header */}
					<View style={{ marginBottom: 28 }}>
						<Text className="text-white text-4xl font-bold">{item.name}</Text>
					</View>

					{/* Variant selector */}
					{variants.length > 1 && (
						<View style={styles.section}>
							<Text className="text-white text-2xl font-semibold">
								Select a variant
							</Text>
							<View style={styles.variantGrid}>
								{variants.map((v) => (
									<View className="w-[25%] p-2" key={v.item_id}>
										<Pressable
											className={twMerge(
												"bg-primaryBg rounded-xl p-8 border-2 border-faintWhite",
												v.item_id === variant?.item_id ? "bg-lighterBg" : "",
											)}
											style={{ elevation: 10 }}
											onPress={() => handleVariantChange(v)}>
											<Text className="text-white text-xl">{v.name}</Text>
											<VariantPriceLabel
												priceCents={v.price}
												displayPriceCents={v.display_price}
												tone="darkBg"
												size="lg"
											/>
										</Pressable>
									</View>
								))}
							</View>
						</View>
					)}

					{/* Rules */}
					{(variant?.rules ?? []).map((rule: Rule) => {
						const ruleSelection = workingItem.selections?.find(
							(s) => s.rule_id === rule.rule_id,
						);
						const totalSelected =
							ruleSelection?.selections.reduce((a, s) => a + s.quantity, 0) ??
							0;
						const isSatisfied = totalSelected >= rule.min_selection;
						const message = getRuleSelectionMessage(rule);

						return (
							<View key={rule.rule_id} style={styles.section}>
								<View style={styles.sectionHeader}>
									<Text className="text-white text-2xl font-semibold">
										{rule.group_name}
									</Text>
								</View>

								<View className="flex-row items-center gap-2">
									<Text className="text-white text-xl italic opacity-75">
										{message}
									</Text>
									<Text
										className={twMerge(
											"text-xl",
											isSatisfied ? "text-green-500" : "text-red-500",
										)}>
										*
									</Text>
								</View>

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
												disabled={
													!sel &&
													totalSelected >= (rule.max_selection ?? Infinity)
												}
												onPress={() =>
													handleRuleSelection(rule, comp, "component")
												}
												ruleComponent={comp}
											/>
										);
									})}
									{(rule.items ?? []).map((item) => {
										const sel = ruleSelection?.selections.find(
											(s) => s.id === item.item_id && s.type === "item",
										);
										return (
											<OptionButton
												key={`item-${item.item_id}`}
												toggled={!!sel}
												type="ruleItem"
												disabled={
													!sel &&
													totalSelected >= (rule.max_selection ?? Infinity)
												}
												onPress={() => handleRuleSelection(rule, item, "item")}
												ruleItem={item}
											/>
										);
									})}
								</View>
							</View>
						);
					})}

					{/* Default Ingredients */}
					{(variant?.components ?? []).length > 0 && (
						<View style={styles.section}>
							<Text className="text-white text-2xl font-semibold">
								Default Ingredients
							</Text>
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
						</View>
					)}

					{/* Special Instructions */}
					<View style={styles.section}>
						<Text className="text-white text-2xl font-semibold">
							Special Instructions
						</Text>
						<TextInput
							className="rounded-xl p-4 text-xl bg-primaryBg text-white border-2 border-faintWhite mt-4"
							placeholder="Any comments for the kitchen?"
							placeholderTextColor="rgba(255,255,255,0.5)"
							value={workingItem.comments || ""}
							onChangeText={(t) =>
								setWorkingData({ workingItem: { ...workingItem, comments: t } })
							}
							multiline
						/>
					</View>

					{/* Promotion */}
					<View style={styles.section}>
						<Text className="text-white text-2xl font-semibold mb-3">
							Promotion
						</Text>
						<AnimatedButton
							className={`flex-row items-center gap-3 px-4 py-3 rounded-xl border-2 ${
								displayedPromo
									? "bg-primary border-primary"
									: "border-faintWhite"
							}`}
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
								className={`text-base font-bold flex-1 ${displayedPromo ? "text-primaryText" : "text-white/70"}`}>
								{displayedPromo
									? displayedPromo.promotion.name
									: "No promotion"}
							</Text>
							<NavArrowRight
								width={14}
								height={14}
								color={
									displayedPromo ? "rgba(0,0,0,0.4)" : "rgba(255,255,255,0.3)"
								}
								strokeWidth={2}
							/>
						</AnimatedButton>
					</View>
				</KeyboardAwareScreen>
			</View>

			{/* Footer */}
			<View
				className="bg-darkerBg px-4 border-t border-faintWhite"
				style={{ height: CUSTOMIZATION_FOOTER_HEIGHT }}>
				<View className="flex-row gap-4 items-center flex-1">
					<Text className="text-white text-3xl font-semibold flex-1 ml-4">
						{workingItem.name}
					</Text>

					<Incrementer
						workingItem={workingItem}
						setWorkingItem={(item) => setWorkingData({ workingItem: item })}
						onDelete={edit != null ? handleDeleteFromCart : undefined}
					/>

					<AnimatedButton
						className={`bg-primary rounded-xl p-4 py-3 border-2 border-faintWhite flex-row items-center gap-2 ${!isValid && "opacity-50"}`}
						onPress={handleAddToCart}
						style={{ elevation: 10 }}>
						<View className="flex-row items-center gap-2">
							<Text className="text-white text-xl font-semibold">
								{edit ? "Update" : "Add to Cart"} $
								{((itemPrice - discountAmount) / 100).toFixed(2)}
							</Text>
							{discountAmount > 0 ? (
								<Text
									className="text-white text-base font-semibold opacity-60"
									style={{ textDecorationLine: "line-through" }}>
									${(itemPrice / 100).toFixed(2)}
								</Text>
							) : null}
						</View>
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
	return (
		<View
			className="flex-row items-center gap-4 border-2 border-faintWhite rounded-xl p-4 py-2 bg-darkerBg"
			style={{ elevation: 10 }}>
			<AnimatedButton
				className="px-2"
				onPress={() => {
					const next = workingItem.quantity - 1;
					if (next <= 0) {
						if (onDelete) {
							onDelete();
							return;
						}
						setWorkingItem({ ...workingItem, quantity: 1 });
						return;
					}
					setWorkingItem({ ...workingItem, quantity: next });
				}}>
				{workingItem.quantity <= 1 && onDelete ? (
					<TrashSolid color="rgba(255,255,255,0.75)" width={20} height={20} />
				) : (
					<NavArrowDownSolid
						color={
							workingItem.quantity === 1
								? "rgba(255,255,255,0)"
								: "rgba(255,255,255,0.75)"
						}
						width={30}
						height={30}
					/>
				)}
			</AnimatedButton>

			<Text className="text-white text-xl font-semibold">
				{workingItem.quantity}
			</Text>

			<AnimatedButton
				className="px-2"
				onPress={() =>
					setWorkingItem({
						...workingItem,
						quantity: workingItem.quantity + 1,
					})
				}>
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

	scroll: { flex: 1 },

	section: { marginBottom: 24 },
	sectionHeader: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		marginBottom: 4,
	},
	grid: { flexDirection: "row", flexWrap: "wrap", marginTop: 8 },

	variantGrid: {
		flexDirection: "row",
		flexWrap: "wrap",
		marginTop: 12,
	},
});
