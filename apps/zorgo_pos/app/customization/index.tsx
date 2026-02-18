import "../../global.css";
import {
	Text,
	TouchableOpacity,
	View,
	Pressable,
	FlatList,
} from "react-native";

import { useState, useEffect, useMemo } from "react";
import * as ScreenOrientation from "expo-screen-orientation";
import { Href, router, useLocalSearchParams } from "expo-router";
import { Platform } from "react-native";

import { SafeAreaProvider } from "react-native-safe-area-context";
import { MenuStore } from "@zorgo/universal";
import { CartStore } from "@zorgo/universal";
import type {
	OrderItem,
	OrderComponent,
	ItemVariant,
	MenuItem as MenuItemType,
	Rule,
	RuleComponent,
	RuleItem,
	MenuItem,
} from "@zorgo/universal";
import { calculateItemPrice } from "@zorgo/universal/utils/priceUtils";
import { twMerge } from "tailwind-merge";
import { Cart } from "iconoir-react-native";
import BackButton from "@zorgo/native/components/BackButton";

if (Platform.OS !== "web") {
	ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
}

const RuleOption = ({
	option,
	onPress,
	selected,
}: {
	option: RuleItem | RuleComponent;
	onPress: () => void;
	selected: boolean;
}) => {
	return (
		<Pressable
			className={twMerge(
				"flex-1 rounded-2xl bg-white p-4 px-6 justify-center border-2 border-[rgba(75,75,100,0.1)]",
				selected && "bg-secondaryBg border-secondaryBg",
			)}
			onPress={onPress}
			style={
				selected ? {} : { elevation: 5, shadowColor: "rgba(75,75,100,0.5)" }
			}>
			<Text
				className={twMerge(
					"text-fontColor font-semibold text-xl",
					selected && "",
				)}>
				{option.name}
			</Text>
			{option.upcharge_price > 0 && (
				<Text
					className={twMerge(
						"text-fontColor font-semibold text-lg opacity-50",
						selected && "",
					)}>
					${(option.upcharge_price / 100).toFixed(2)}
				</Text>
			)}
		</Pressable>
	);
};

const Incrementer = ({
	count,
	setCount,
}: {
	count: number;
	setCount: (count: number) => void;
}) => {
	return (
		<View className="flex-row items-center gap-4">
			<Pressable
				className="w-10 h-10 rounded-full items-center justify-center bg-white border-2 border-[rgba(75,75,100,0.1)]"
				onPress={() => setCount(count - 1)}
				style={{ elevation: 5, shadowColor: "rgba(75,75,100,0.5)" }}>
				<Text className="text-fontColor text-3xl font-bold">-</Text>
			</Pressable>

			<Text className="text-fontColor text-2xl font-bold">{count}</Text>

			<Pressable
				className="w-10 h-10 rounded-full items-center justify-center bg-white border-2 border-[rgba(75,75,100,0.1)]"
				onPress={() => setCount(count + 1)}
				style={{ elevation: 5, shadowColor: "rgba(75,75,100,0.5)" }}>
				<Text className="text-fontColor text-2xl font-bold">+</Text>
			</Pressable>
		</View>
	);
};

export default function Index() {
	const { base_item_id, item_id, edit, item_index } = useLocalSearchParams<{
		base_item_id: string;
		item_id: string;
		edit: string;
		item_index: string;
	}>();

	const menuItems = MenuStore((state) => state.items);
	const categories = MenuStore((state) => state.categories);
	const addItem = CartStore((state) => state.addItem);
	const updateItem = CartStore((state) => state.updateItem);

	const isEditing = edit === "true";

	const baseMenuItem: MenuItem | undefined = base_item_id
		? menuItems.find((item) => item.base_item_id === parseInt(base_item_id))
		: menuItems.find((item) =>
				item.variants.some((v) => v.item_id === parseInt(item_id)),
			);

	const editingItem: OrderItem | null =
		isEditing && item_index
			? (CartStore.getState().workingOrder.items[parseInt(item_index)] ?? null)
			: null;

	const createWorkingItem = (variant: ItemVariant): OrderItem => ({
		item_id: variant.item_id,
		name: variant.name,
		quantity: 1,
		price: variant.price,
		components: variant.components?.map((component) => ({
			...component,
			quantity_servings: component.servings_per_item ?? 1,
		})) as OrderComponent[],
		selections: [],
	});

	const getInitialVariant = (): ItemVariant | null => {
		if (!baseMenuItem) return null;
		if (isEditing && item_id) {
			return (
				baseMenuItem.variants.find((v) => v.item_id === parseInt(item_id)) ??
				null
			);
		}
		return baseMenuItem.variants.length === 1 ? baseMenuItem.variants[0] : null;
	};

	const [selectedVariant, setSelectedVariant] = useState<ItemVariant | null>(
		getInitialVariant,
	);

	const [workingItem, setWorkingItem] = useState<OrderItem | null>(() => {
		if (!selectedVariant) return null;
		if (isEditing && editingItem) return editingItem;
		return createWorkingItem(selectedVariant);
	});

	useEffect(() => {
		if (!selectedVariant) {
			setWorkingItem(null);
			return;
		}
		if (isEditing && editingItem) {
			setWorkingItem(editingItem);
		} else {
			setWorkingItem(createWorkingItem(selectedVariant));
		}
	}, [selectedVariant]);

	const categoryRules = useMemo(() => {
		if (!baseMenuItem) return [];
		const category = categories.find(
			(c) => c.category_id === baseMenuItem.category_id,
		);
		return category?.rules ?? [];
	}, [baseMenuItem, categories]);

	const rules = useMemo<Rule[]>(() => {
		return [
			...(selectedVariant?.rules ?? []),
			...(baseMenuItem?.rules ?? []),
			...categoryRules,
		];
	}, [selectedVariant, baseMenuItem, categoryRules]);

	const price = useMemo(() => {
		if (!workingItem) return 0;
		return calculateItemPrice(workingItem);
	}, [workingItem]);

	const toggleSelection = (
		rule: Rule,
		option: RuleComponent | RuleItem,
		type: "component" | "item",
	) => {
		if (!workingItem) return;
		const optionId =
			type === "component"
				? (option as RuleComponent).component_id
				: (option as RuleItem).item_id;

		const selections = (workingItem.selections ?? []).map((s) => ({
			...s,
			selections: [...s.selections],
		}));
		let ruleSelection = selections.find((s) => s.rule_id === rule.rule_id);
		if (!ruleSelection) {
			ruleSelection = {
				rule_id: rule.rule_id!,
				group_name: rule.group_name,
				selections: [],
			};
			selections.push(ruleSelection);
		}
		const existingIdx = ruleSelection.selections.findIndex(
			(s) => s.id === optionId,
		);
		if (existingIdx >= 0) {
			ruleSelection.selections.splice(existingIdx, 1);
		} else {
			ruleSelection.selections.push({
				type,
				id: optionId,
				quantity: 1,
				upcharge: option.upcharge_price,
				name: option.name,
			});
		}
		setWorkingItem({ ...workingItem, selections });
	};

	const isOptionSelected = (rule: Rule, optionId: number): boolean => {
		if (!workingItem) return false;
		return (
			workingItem.selections?.some(
				(s) =>
					s.rule_id === rule.rule_id &&
					s.selections.some((sel) => sel.id === optionId),
			) ?? false
		);
	};

	const handleSave = () => {
		if (!workingItem) return;
		if (isEditing && item_index) {
			updateItem(workingItem, parseInt(item_index));
		} else {
			addItem(workingItem);
		}
		router.dismissTo("/menu");
	};

	if (!baseMenuItem) {
		router.dismissTo("/menu");
		return null;
	}

	if (isEditing && item_index && !editingItem) {
		router.dismissTo("/menu");
		return null;
	}

	// Variant selection screen
	if (!selectedVariant && baseMenuItem.variants.length > 1) {
		return (
			<SafeAreaProvider style={{ backgroundColor: "white" }}>
				<View className="p-8 flex-1">
					<BackButton onPress={() => router.dismissTo("/menu")} />

					<View className="flex-1 items-center justify-center">
						<View className="w-1/3 gap-4">
							<View className="mb-4">
								<Text className="text-4xl text-fontColor font-semibold">
									{baseMenuItem.name}
								</Text>
								<Text className="text-xl text-fontColor font-semibold opacity-75">
									Please select a variation.
								</Text>
							</View>

							{baseMenuItem.variants.map((variant) => (
								<TouchableOpacity
									key={variant.item_id}
									onPress={() => setSelectedVariant(variant)}
									className="bg-white rounded-2xl p-4 flex flex-row items-center justify-between border-2 border-[rgba(75,75,100,0.1)]"
									style={{ elevation: 5, shadowColor: "rgba(75,75,100,0.5)" }}>
									<Text className="text-xl text-fontColor font-semibold">
										{variant.name}
									</Text>
									<Text className="text-xl text-fontColor font-semibold opacity-75">
										${(variant.price / 100).toFixed(2)}
									</Text>
								</TouchableOpacity>
							))}
						</View>
					</View>
				</View>
			</SafeAreaProvider>
		);
	}

	if (!selectedVariant || !workingItem) {
		router.dismissTo("/menu");
		return null;
	}

	return (
		<SafeAreaProvider style={{ backgroundColor: "white" }}>
			<View className="p-8 flex-1">
				<BackButton
					onPress={() => {
						if (baseMenuItem.variants.length > 1 && !isEditing) {
							setSelectedVariant(null);
						} else {
							router.dismissTo("/menu");
						}
					}}
				/>

				<View className="flex-1 w-[75%] mx-auto">
					{/* name and incrementer */}
					<View className="flex-row gap-8 items-center">
						<Text className="text-4xl text-fontColor font-semibold">
							{selectedVariant.name}
						</Text>
						<Incrementer
							count={workingItem.quantity}
							setCount={(q) =>
								setWorkingItem({ ...workingItem, quantity: Math.max(1, q) })
							}
						/>
					</View>

					<View className="h-[2px] bg-[rgb(75,75,100,0.15)] my-8" />

					<FlatList
						className="flex-1"
						data={rules}
						keyExtractor={(rule) => String(rule.rule_id)}
						renderItem={({ item: rule }) => {
							const options: {
								option: RuleComponent | RuleItem;
								type: "component" | "item";
								id: number;
							}[] = [
								...(rule.components ?? []).map((c) => ({
									option: c as RuleComponent | RuleItem,
									type: "component" as const,
									id: c.component_id,
								})),
								...(rule.items ?? []).map((i) => ({
									option: i as RuleComponent | RuleItem,
									type: "item" as const,
									id: i.item_id,
								})),
							];

							if (options.length === 0) return null;

							return (
								<>
									<View>
										<Text className="text-3xl text-fontColor font-semibold">
											{rule.group_name}
										</Text>
										<Text className="text-xl text-fontColor font-semibold opacity-75 mb-8">
											{rule.min_selection === rule.max_selection
												? `Choose ${rule.min_selection}`
												: `Choose ${rule.min_selection} - ${rule.max_selection ?? "any"}`}
										</Text>

										<View className="flex-row flex-wrap">
											{options.map((opt, index) => (
												<View
													key={opt.id}
													className={twMerge(
														"px-2 w-1/3 mb-4",
														index % 3 === 0 && "pl-0",
														index % 3 === 2 && "pr-0",
													)}>
													<RuleOption
														option={opt.option}
														onPress={() =>
															toggleSelection(rule, opt.option, opt.type)
														}
														selected={isOptionSelected(rule, opt.id)}
													/>
												</View>
											))}
										</View>

											{/* This block still needs functionality implemented. Look at kiosk for reference. */}
										<View className="w-full">
											<Text className="text-[2.5rem] font-bold text-backgroundText mb-3">
												Default Ingredients
											</Text>
											<View className="gap-4 flex flex-row flex-wrap">
												{/* {(selectedVariant.components ?? []).map((component) => {
													const selected =
														workingItem.components?.some(
															(c) => c.id === component.id,
														) || false;

													return defaultOption(
														workingItem,
														setWorkingItem,
														component,
														selected,
													);
												})} */}
											</View>
										</View>
									</View>
									<View className="h-[2px] bg-[rgb(75,75,100,0.15)] my-8" />
								</>
							);
						}}
					/>
					<Pressable
						className="bg-primary p-6 px-8 rounded-2xl mt-8 flex-row items-center justify-between"
						onPress={handleSave}>
						<View className="flex-row items-center gap-4">
							<Cart width={25} height={25} color={"white"} strokeWidth={2.5} />
							<Text className="text-primaryText text-2xl font-semibold">
								{isEditing ? "Update Item" : "Add to Cart"}
							</Text>
						</View>

						<Text className="text-primaryText text-2xl font-semibold">
							${(price / 100).toFixed(2)}
						</Text>
					</Pressable>
				</View>
			</View>
		</SafeAreaProvider>
	);
}
