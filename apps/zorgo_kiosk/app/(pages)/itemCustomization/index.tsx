import { useRouter, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "@zorgo/native/components/Image";
import { Text, View, StyleSheet, ScrollView, Pressable } from "react-native";
import { useState, useEffect, useMemo } from "react";
import twMerge, { twJoin } from "tailwind-merge";
import React from "react";
import {
	OrderItem,
	MenuStore,
	OrderComponent,
	ItemVariant,
	MenuItem,
} from "@zorgo";
import option from "./_components/option";
import CartStore from "@zorgo/universal/store/CartStore";
import selectedOption from "./_components/selectedOption";
import defaultOption from "./_components/defaultOption";
import { calculateItemPrice } from "@zorgo/universal/utils/priceUtils";
import VariantSelector from "./_components/variantSelector";
import { NavArrowLeft } from "iconoir-react-native";

export default function ItemCustomization() {
	const router = useRouter();
	const { base_item_id, item_id, edit, item_index } = useLocalSearchParams<{
		base_item_id: string;
		item_id: string; // Used when editing from cart (variant's item_id)
		edit: string;
		item_index: string;
	}>();
	const menu = MenuStore((state) => state.items);

	const isEditing = edit === "true";

	// Find the base MenuItem from the store
	// If base_item_id is provided, use it directly
	// If item_id is provided (editing from cart), find the base item that contains this variant
	const baseMenuItem: MenuItem | undefined = base_item_id
		? menu.find((item) => item.base_item_id === parseInt(base_item_id))
		: menu.find((item) =>
			item.variants.some((v) => v.item_id === parseInt(item_id || "0"))
		);

	// Get editing item if in edit mode
	const editingItem: OrderItem | null =
		isEditing && item_index
			? (CartStore.getState().workingOrder.items[parseInt(item_index)] ?? null)
			: null;

	// Helper to create a working item from a variant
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

	// Determine initial variant: auto-select if only 1 variant, otherwise null
	// For editing: find the variant matching the cart item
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
		getInitialVariant
	);

	let rules = [...(selectedVariant?.rules ?? []), ...(baseMenuItem?.rules ?? [])];

	// Working item state
	const [workingItem, setWorkingItem] = useState<OrderItem | null>(() => {
		if (!selectedVariant) return null;
		if (isEditing && editingItem) return editingItem;
		return createWorkingItem(selectedVariant);
	});

	// Update workingItem when selectedVariant changes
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

	const price = useMemo(() => {
		if (!workingItem) return 0;
		return calculateItemPrice(workingItem);
	}, [workingItem]);

	// list of components solely for display where the boolean is true if the component is not an original component
	const workingComponents = useMemo(
		() =>
			workingItem?.components
				?.filter((component) => component.quantity_servings > 0)
				.map((component) => ({
					id: component.id,
					name: component.name,
					isOriginal: true,
				}))
				.sort((a, b) => a.name.localeCompare(b.name)) ?? [],
		[workingItem?.components]
	);

	const [components, setComponents] = useState<
		{ id: number; name: string; isOriginal: boolean }[]
	>([]);

	const buttonClasses = useMemo(() => {
		if (!selectedVariant || !workingItem) return "bg-background";

		// true when all rules with required selections have at least the minimum number of selections
		const isValid = (selectedVariant.rules ?? []).every((rule) => {
			return (
				// either there are no required selection or the sum of all selections is greater than or equal to the minimum selection
				rule.min_selection === 0 ||
				rule.min_selection <=
				(workingItem.selections
					?.find((s) => s.rule_id === rule.rule_id)
					?.selections.reduce(
						(acc, selection) => acc + selection.quantity,
						0
					) || 0)
			);
		});

		console.log("isValid", isValid);
		return isValid ? "bg-primary text-primaryText" : "bg-background text-backgroundText";
	}, [workingItem?.selections, selectedVariant?.rules]);

	useEffect(() => {
		if (!workingItem) return;

		// instead of original components
		const newComponents = workingItem.selections
			?.map((rule) => {
				return rule.selections.map((selection) => {
					return {
						id: selection.id,
						name: selection.name,
						isOriginal: false,
					};
				});
			})
			.flat();

		setComponents(
			[...(workingComponents || []), ...(newComponents || [])].sort((a, b) =>
				a.name.localeCompare(b.name)
			)
		);
	}, [workingItem?.selections, workingItem?.components, workingComponents]);

	const addItem = CartStore((state) => state.addItem);
	const updateItem = CartStore((state) => state.updateItem);

	// Don't render if no base item found
	if (!baseMenuItem) {
		router.back();
		return null;
	}

	// Don't render if editing and no editing item found
	if (isEditing && item_index && !editingItem) {
		router.back();
		return null;
	}

	function handleUpdateItem() {
		if (!workingItem) return;
		updateItem(workingItem, parseInt(item_index));
		router.dismissTo("/cart");
	}

	function handleAddToCart() {
		if (!workingItem) return;
		addItem(workingItem);
		router.dismissTo("/menu");
	}

	// Show variant selection when no variant is selected and there are multiple variants
	const showVariantSelection =
		!selectedVariant && baseMenuItem.variants.length > 1;

	return (
		<SafeAreaView
			edges={["top", "bottom"]}
			className="h-full bg-white" >
			{/* back button in the corner */}
			< Pressable
				className="relative left-4 top-4 w-[60px] h-[60px] bg-fontColor rounded-[20px] justify-center items-center z-10"
				style={styles.shadow}
				onPress={() => {
					if (selectedVariant && baseMenuItem.variants.length > 1) {
						// Go back to variant selection
						setSelectedVariant(null);
					} else {
						router.back();
					}
				}}
			>
				<NavArrowLeft width={30} height={30} color="white"  strokeWidth={3} />
			</Pressable >

			{
				showVariantSelection ? (
					// Variant Selection View
					<View className="mt-24 flex-1 overflow-auto px-24 h-full" >
						<View className="flex-row items-center justify-between">
							<Text className="w-full text-[5rem] font-bold text-fontColor">
								{baseMenuItem.name}
							</Text>
						</View>
						<Text className="text-[2rem] text-gray-500 mb-8">Select a size</Text>
						<VariantSelector
							variants={baseMenuItem.variants}
							onSelect={setSelectedVariant}
						/>
					</View>
				) : selectedVariant && workingItem ? (
					// Customization View
					<>
						<View className="flex-1 overflow-auto px-12 h-full">
							{/* item information */}
							<View className="py-8">
								<View className="flex flex-col items-center mb-8">
									<View className="w-full">
										<Text
											numberOfLines={2}
											ellipsizeMode="tail"
											className=" w-4/5 text-start text-[4.6rem] font-bold text-fontColor">
											{selectedVariant.name}
										</Text>
									</View>
									<View className="w-full absolute bottom-0">
										{workingItem.price && (
											<Text className="text-right text-[2.5rem] text-fontColor">
												${(price / 100).toFixed(2)}
											</Text>
										)}
									</View>
								</View>
								<Text className="text-[1.8rem] text-fontColor">
									{components.map((component, index) => {
										let ending;

										if (index === components.length - 1) {
											ending = ".";
										} else if (index === components.length - 2) {
											ending = ", and ";
										} else {
											ending = ", ";
										}

										if (component.isOriginal) {
											return (
												<Text key={index} className="text-fontColor">
													{component.name + ending}
												</Text>
											);
										} else {
											return (
												<Text key={index} className="text-primary">
													{component.name}
													<Text className="text-fontColor">{ending}</Text>
												</Text>
											);
										}
									})}
								</Text>
							</View>

							{/* customization options */}
							<ScrollView className="h-full mt-2">
								{rules.map((rule) => {
									const required = rule.min_selection > 0;

									const numSelected =
										workingItem.selections &&
										workingItem.selections.reduce(
											(acc, selection) =>
												acc +
												selection.selections.reduce(
													(acc, selection) => acc + selection.quantity,
													0
												),
											0
										);

									const maxSelected =
										numSelected &&
										numSelected >= (rule.max_selection ?? Infinity);

									return (
										<View key={rule.rule_id} className="mb-12">
											<View className="flex-row items-center gap-3 mb-2">
												<Text className="text-[2.5rem] font-bold text-fontColor">
													{rule.group_name}
												</Text>
												{required && (
													<View className="bg-green-400 rounded-full px-4 py-1">
														<Text className="text-white text-[1rem] font-medium">
															{rule.min_selection} Required
														</Text>
													</View>
												)}
											</View>
											{(rule.max_selection ?? 0) > 1 &&
												rule.min_selection !== rule.max_selection && (
													<Text className="text-[1.2rem] text-gray-500 mb-4">
														{maxSelected
															? `Max Selected`
															: `Up to ${rule.max_selection}`}
													</Text>
												)}

											<View className="gap-4 flex-row flex-wrap">
												{rule.components?.map((component) => {
													// if the component is present in your selections
													const selection = workingItem.selections?.find(
														(s) =>
															s.rule_id === rule.rule_id &&
															s.selections.some(
																(s) => s.id === component.component_id
															)
													);

													if (selection) {
														// render the selected option
														return selectedOption(
															workingItem,
															setWorkingItem,
															component,
															rule,
															"component"
														);
													}
													// render the option
													return option(
														workingItem,
														setWorkingItem,
														component,
														rule,
														"component"
													);
												})}
												{rule.items?.map((item) => {
													// render the selection option
													const selection = workingItem.selections?.find(
														(s) =>
															s.rule_id === rule.rule_id &&
															s.selections.some((s) => s.id === item.item_id)
													);
													if (selection) {
														// render the selected option
														return selectedOption(
															workingItem,
															setWorkingItem,
															item,
															rule,
															"item"
														);
													}
													// render the option
													return option(
														workingItem,
														setWorkingItem,
														item,
														rule,
														"item"
													);
												})}
											</View>
										</View>
									);
								})}

								{/* remove components */}
								<View className="w-full">
									<Text className="text-[2.5rem] font-bold text-backgroundText mb-3">
										Default Ingredients
									</Text>
									<View className="gap-4 flex flex-row flex-wrap">
										{(selectedVariant.components ?? []).map((component) => {
											const selected =
												workingComponents?.some((c) => c.id === component.id) ||
												false;

											return defaultOption(
												workingItem,
												setWorkingItem,
												component,
												selected
											);
										})}
									</View>
								</View>
							</ScrollView>
						</View>

						{/* bottom view */}
						<View className="p-8 gap-4 w-full flex flex-row">
							<Pressable
								onPress={isEditing ? handleUpdateItem : handleAddToCart}
								className={twJoin(
									"w-3/4 h-24 p-6 px-12 rounded-xl flex justify-center items-center flex-row gap-6",
									buttonClasses
								)}
							>
								<Image
									source={require("../../../assets/images/cart.png")}
									className="h-8 w-8"
								/>
								<Text className="text-white text-2xl font-bold">
									{isEditing ? "Update Item" : "Add to cart"}
								</Text>
							</Pressable>

							<View className="w-1/4 rounded-xl border border-gray-300 p-2 flex flex-row justify-between items-center">
								<Pressable
									onPress={() => {
										if (workingItem.quantity <= 1) {
											return;
										}
										setWorkingItem({
											...workingItem,
											quantity: workingItem.quantity - 1,
										});
									}}
									className="aspect-square w-1/3 bg-gray-300 rounded-xl flex items-center justify-center"
								>
									<Image
										source={require("../../../assets/images/minus.png")}
										className="w-6 h-6"
									/>
								</Pressable>
								<Text className="text-fontColor text-2xl font-bold w-1/3 text-center">
									{workingItem.quantity}
								</Text>
								<Pressable
									onPress={() => {
										console.log("adding quantity", workingItem.quantity);
										setWorkingItem({
											...workingItem,
											quantity: workingItem.quantity + 1,
										});
									}}
									className="aspect-square w-1/3 bg-gray-300 rounded-xl flex items-center justify-center"
								>
									<Image
										source={require("../../../assets/images/plus.png")}
										className="w-6 h-6"
									/>
								</Pressable>
							</View>
						</View>
					</>
				) : null}
		</SafeAreaView >
	);
}

const styles = StyleSheet.create({
	shadow: {
		shadowColor: "#000",
		shadowOffset: { width: 0, height: 4 },
		shadowOpacity: 0.25,
		shadowRadius: 10,
		elevation: 10,
	},
});
