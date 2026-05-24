import React, {
	useState,
	useEffect,
	useMemo,
	useCallback,
	useRef,
} from "react";
import {
	View,
	Text,
	StyleSheet,
	TextInput,
	Pressable,
	Keyboard,
} from "react-native";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import { CartStore, PromotionStore, useGetMenu } from "@zorgo/universal";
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
} from "@zorgo/universal/interfaces";
import { twMerge } from "tailwind-merge";
import { KeyboardAwareScreen } from "../EmployeeInputComponents/KeyboardAwareScreen";
import { VariantPriceLabel } from "../VariantPriceLabel";
import { openPromoCatalogModal } from "../ModalMounter";
import {
	calculateItemPrice,
	calculatePromoDiscount,
	createOrderItemFromVariant,
	getBaseItemFromVariant,
} from "@zorgo/universal/utils";

interface RuleSelectionModalProps {
	baseItemId?: number;
	variant?: ItemVariant;
	editMode?: boolean;
	editIndex?: number;
	existingItem?: OrderItem;
}

interface RuleSelectionWorkingData {
	workingItem: OrderItem | null;
}

const CUSTOMIZATION_FOOTER_HEIGHT = 112;

export default function RuleSelectionModal({
	variant: variantFromProps,
	baseItemId,
	editMode = false,
	editIndex,
	existingItem,
}: RuleSelectionModalProps) {
	const addItem = CartStore((s) => s.addItem);
	const updateItem = CartStore((s) => s.updateItem);
	const removeItem = CartStore((s) => s.removeItem);
	const cart = CartStore((s) => s.workingOrder);

	const close = useModalStore((s) => s.close);
	const setWorkingData = useModalStore((s) => s.setWorkingData);
	const getWorkingData = useModalStore((s) => s.getWorkingData);
	const workingItem = useModalStore(
		(s) =>
			(s.stack[s.stack.length - 1]?.workingData as RuleSelectionWorkingData)
				?.workingItem ?? null,
	);

	const allPromotions = PromotionStore((s) => s.allPromotions);
	const menu = useGetMenu();
	const [keyboardHeight, setKeyboardHeight] = useState(0);

	const variants = useMemo<ItemVariant[]>(() => {
		if (baseItemId != null) {
			return menu.find((i) => i.base_item_id === baseItemId)?.variants ?? [];
		}
		return variantFromProps ? [variantFromProps] : [];
	}, [baseItemId, menu, variantFromProps]);

	const variant = useMemo<ItemVariant | null>(() => {
		if (variantFromProps) return variantFromProps;
		if (!workingItem) return null;
		return variants.find((v) => v.item_id === workingItem.item_id) ?? null;
	}, [workingItem, variantFromProps, variants]);

	useEffect(() => {
		const show = Keyboard.addListener("keyboardDidShow", (e) =>
			setKeyboardHeight(e.endCoordinates.height),
		);
		const hide = Keyboard.addListener("keyboardDidHide", () =>
			setKeyboardHeight(0),
		);
		return () => {
			show.remove();
			hide.remove();
		};
	}, []);

	const initialized = useRef(false);
	useEffect(() => {
		if (initialized.current || workingItem) return;
		const v = variantFromProps ?? variants[0] ?? null;
		if (!v) return;
		const parent = getBaseItemFromVariant(menu, v, baseItemId);
		if (!parent) return;
		initialized.current = true;
		setWorkingData({
			workingItem:
				editMode && existingItem
					? existingItem
					: createOrderItemFromVariant(v, parent),
		} satisfies RuleSelectionWorkingData);
	}, [
		menu,
		workingItem,
		variants,
		variantFromProps,
		baseItemId,
		editMode,
		existingItem,
		setWorkingData,
	]);

	const setWorkingItem = useCallback(
		(
			updater:
				| OrderItem
				| null
				| ((prev: OrderItem | null) => OrderItem | null),
		) => {
			const current = getWorkingData() as RuleSelectionWorkingData | undefined;
			const next =
				typeof updater === "function"
					? updater(current?.workingItem ?? null)
					: updater;
			setWorkingData({ workingItem: next });
		},
		[getWorkingData, setWorkingData],
	);

	const handleVariantChange = useCallback(
		(nextVariant: ItemVariant) => {
			const parent = getBaseItemFromVariant(menu, nextVariant, baseItemId);
			if (!parent) return;
			const next = createOrderItemFromVariant(nextVariant, parent);
			if (workingItem) {
				next.quantity = workingItem.quantity;
				next.comments = workingItem.comments;
			}
			setWorkingData({ workingItem: next });
		},
		[baseItemId, menu, workingItem, setWorkingData],
	);

	const displayedPromo = useMemo(() => {
		if (!workingItem?.applied_promo_id) return null;
		const promo = allPromotions.find((p) => p.id === workingItem.applied_promo_id);
		if (!promo) return null;
		const mockOrder = { ...cart, items: [workingItem] };
		const discount = calculatePromoDiscount(promo, mockOrder, new Date());
		return discount > 0 ? { promotion: promo, discount } : null;
	}, [workingItem?.applied_promo_id, allPromotions, cart]);

	const itemPrice = workingItem ? calculateItemPrice(workingItem) : 0;
	const discountAmount = displayedPromo?.discount ?? 0;

	const isValid = useMemo(() => {
		if (!variant || !workingItem) return false;
		return (variant.rules ?? []).every((rule) => {
			if (rule.min_selection === 0) return true;
			const count =
				workingItem.selections
					?.find((s) => s.rule_id === rule.rule_id)
					?.selections.reduce((acc, s) => acc + s.quantity, 0) ?? 0;
			return count >= rule.min_selection;
		});
	}, [variant, workingItem]);

	const handleRuleSelection = (
		rule: Rule,
		option: RuleComponent | RuleItem,
		type: "component" | "item",
	) => {
		const id =
			type === "component"
				? (option as RuleComponent).component_id
				: (option as RuleItem).item_id;

		setWorkingItem((currentItem) => {
			if (!currentItem) return currentItem;

			const currentSelections = currentItem.selections ?? [];
			const existingRuleSelection = currentSelections.find(
				(s) => s.rule_id === rule.rule_id,
			);
			const isAlreadySelected = existingRuleSelection?.selections.some(
				(sel) => sel.id === id && sel.type === type,
			);

			if (isAlreadySelected) {
				return {
					...currentItem,
					selections: currentSelections
						.map((rs) =>
							rs.rule_id === rule.rule_id
								? {
										...rs,
										selections: rs.selections.filter(
											(sel) => !(sel.id === id && sel.type === type),
										),
									}
								: rs,
						)
						.filter((rs) => rs.selections.length > 0),
				};
			}

			const currentCount =
				existingRuleSelection?.selections.reduce((t, s) => t + s.quantity, 0) ??
				0;
			if (rule.max_selection != null && currentCount >= rule.max_selection) {
				return currentItem;
			}

			const newSelection = {
				id,
				quantity: 1,
				type,
				upcharge: option.upcharge_price || 0,
				name: option.name,
			};

			if (existingRuleSelection) {
				return {
					...currentItem,
					selections: currentSelections.map((rs) =>
						rs.rule_id === rule.rule_id
							? { ...rs, selections: [...rs.selections, newSelection] }
							: rs,
					),
				};
			}

			return {
				...currentItem,
				selections: [
					...currentSelections,
					{
						rule_id: rule.rule_id!,
						group_name: rule.group_name,
						selections: [newSelection],
					},
				],
			};
		});
	};

	function handlePromoSelect(promo: Promotion | null) {
		const { stack: liveStack, setWorkingData: liveSet } =
			useModalStore.getState();
		const ruleIdx = liveStack.findIndex(
			(m) => m.type === "RULE_SELECTION_MODAL",
		);
		if (ruleIdx < 0) return;
		const depth = liveStack.length - 1 - ruleIdx;
		const parentItem = (
			liveStack[ruleIdx]?.workingData as RuleSelectionWorkingData
		)?.workingItem;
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
		if (editMode && editIndex !== undefined) {
			updateItem(workingItem, editIndex, promoOverride);
		} else {
			addItem(workingItem, promoOverride);
		}
	};

	const handleDeleteFromCart = useCallback(() => {
		if (!editMode || editIndex == null) return;
		removeItem(editIndex);
		close();
	}, [close, editIndex, editMode, removeItem]);

	if (!workingItem) return null;

	const baseItemName =
		(variant ? getBaseItemFromVariant(menu, variant, baseItemId)?.name : null) ??
		workingItem.name;

	return (
		<View style={styles.container}>
			{/* Content */}
			<View style={styles.scroll}>
				<KeyboardAwareScreen spaceHeight={keyboardHeight} centerWhenKeyboardHidden={false}>
					{/* Item name header */}
					<View style={{ marginBottom: 28 }}>
						<Text className="text-white text-4xl font-bold">{baseItemName}</Text>
					</View>

					{/* Variant selector */}
					{baseItemId != null && variants.length > 1 && (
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

						let message = "";
						const max = rule.max_selection;
						const min = rule.min_selection;
						if (max != null && max !== Infinity) {
							message =
								min === max ? `Choose ${min}` : `Choose ${min} to ${max}`;
						} else if (min > 0) {
							message = `Choose at least ${min}`;
						} else {
							message = "Choose any";
						}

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
											onPress={() => {
												const originalQuantity =
													original?.servings_per_item ?? 1;
												setWorkingItem((currentItem) => {
													if (!currentItem) return currentItem;
													return {
														...currentItem,
														components: currentItem.components?.map((c) =>
															c.id === comp.id
																? {
																		...c,
																		quantity_servings:
																			c.quantity_servings > 0
																				? 0
																				: originalQuantity,
																	}
																: c,
														),
													};
												});
											}}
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
								setWorkingItem((currentItem) =>
									currentItem ? { ...currentItem, comments: t } : currentItem,
								)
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
						setWorkingItem={(item) => setWorkingItem(item)}
						onDelete={
							editMode && editIndex != null ? handleDeleteFromCart : undefined
						}
					/>

					<AnimatedButton
						className={`bg-primary rounded-xl p-4 py-3 border-2 border-faintWhite flex-row items-center gap-2 ${!isValid && "opacity-50"}`}
						onPress={handleAddToCart}
						style={{ elevation: 10 }}>
						<View className="flex-row items-center gap-2">
							<Text className="text-white text-xl font-semibold">
								{editMode ? "Update" : "Add to Cart"} $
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
