import "../../global.css";
import {
	Text,
	TouchableOpacity,
	View,
	TextInput,
	Pressable,
	FlatList,
	ActivityIndicator,
} from "react-native";

import MenuItem from "../components/MenuItem";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import * as ScreenOrientation from "expo-screen-orientation";
import { Href, Link, router } from "expo-router";
import { Platform } from "react-native";

import { SafeAreaProvider } from "react-native-safe-area-context";
import {
	BrandingStore,
	calculateOrderTotal,
	MenuStore,
} from "@zorgo/universal";
import { CartStore, Category } from "@zorgo/universal";
import type { RuleSelection } from "@zorgo/universal";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";

import {
	openEditItemModal,
	openVariantSelectionModal,
	openPhoneInputModal,
} from "../components/ModalMounter";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import { twMerge } from "tailwind-merge";
import { EditPencil } from "iconoir-react-native";
import BackButton from "@zorgo/native/components/BackButton";

if (Platform.OS !== "web") {
	ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
}

export default function Index() {
	// data n stuff
	const categories = MenuStore((state) => state.categories);
	const items = MenuStore((state) => state.items);
	const cart = CartStore((state) => state.workingOrder);
	const customer = CartStore((state) => state.workingOrder.customer);
	const createPosOrder = useOrderStore((state) => state.createPosOrder);
	const closeModal = useModalStore((state) => state.close);
	const subtotal = calculateOrderTotal(cart);

	// Check if customer has been set (has name or customer_id)
	const hasCustomer = !!(customer?.first_name || customer?.customer_id);

	const [isCreatingOrder, setIsCreatingOrder] = useState(false); // for the spinner animation on the add order button
	const [isPaying, setIsPaying] = useState(false); // for the spinner animation on the pay button

	// Proceed to add order (extracted for reuse)
	const proceedToAddOrder = async () => {
		setIsCreatingOrder(true);
		try {
			await createPosOrder();
			CartStore.getState().resetOrder();
			router.push("/");
		} catch (error) {
			console.error("Failed to create order:", error);
		} finally {
			setIsCreatingOrder(false);
		}
	};

	// Create order and go back to orders list
	const handleAddOrder = async () => {
		if (cart.items.length === 0) return;

		const currentCustomer = CartStore.getState().workingOrder.customer;
		if (!currentCustomer?.first_name && !currentCustomer?.customer_id) {
			// Force phone modal - on close, proceed to add order anyway
			openPhoneInputModal(
				(c) => {
					CartStore.getState().setCustomer(c);
					closeModal();
					proceedToAddOrder();
				},
				() => {
					// onClose callback - proceed to add order even if modal is dismissed
					proceedToAddOrder();
				},
			);
			return;
		}

		proceedToAddOrder();
	};

	// Proceed to payment (extracted for reuse)
	const proceedToPayment = async () => {
		setIsPaying(true);
		try {
			const orderId = await createPosOrder();
			CartStore.getState().resetOrder();
			router.push(`/payment?orderId=${orderId}` as Href);
		} catch (error) {
			console.error("Failed to create order:", error);
		} finally {
			setIsPaying(false);
		}
	};

	// Create order and immediately go to payment
	const handleAddOrderAndPay = async () => {
		if (cart.items.length === 0) return;

		const currentCustomer = CartStore.getState().workingOrder.customer;
		if (!currentCustomer?.first_name && !currentCustomer?.customer_id) {
			// Force phone modal - on close, proceed to payment anyway
			openPhoneInputModal(
				(c) => {
					CartStore.getState().setCustomer(c);
					closeModal();
					proceedToPayment();
				},
				() => {
					// onClose callback - proceed to payment even if modal is dismissed
					proceedToPayment();
				},
			);
			return;
		}

		proceedToPayment();
	};

	const menu = useMemo(() => {
		return categories.map((category: Category) => {
			return {
				...category,
				items: items.filter(
					(item) => item.category_id === category.category_id,
				),
			};
		});
	}, [items, categories]);

	// ui states
	const [currentCategory, setCurrentCategory] = useState(0);

	const categoryTabs = useMemo<Category[]>(() => {
		const everything: Category = { category_id: -1, name: "Everything", rules: [] };
		return [everything, ...(categories ?? [])];
	}, [categories]);

	const onViewableItemsChanged = useCallback(({ viewableItems }: any) => {
		if (viewableItems && viewableItems.length > 0) {
			setCurrentCategory(viewableItems[0].index ?? 0);
		}
	}, []);

	const flatListRef = useRef<FlatList>(null);
	const scrollToIndex = (index: number) => {
		flatListRef.current?.scrollToIndex({
			animated: true,
			index: index,
			viewOffset: 0,
			viewPosition: 0,
		});
	};

	const categoryScrollRef = useRef<FlatList>(null);

	useEffect(() => {
		setTimeout(function () {
			categoryScrollRef.current?.scrollToIndex({
				animated: true,
				index: currentCategory,
				viewPosition: 0, // Position at the left edge
			});
		}, 100);
	}, [currentCategory]);

	const [searchText, setSearchText] = useState("");

	const backgroundText = BrandingStore(
		(state) => state.branding.background_text,
	);

	const selectionsToString = (ruleSelections: RuleSelection[]) => {
		return ruleSelections
			.map((group) => {
				const groupPrefix = group.group_name ? `${group.group_name}: ` : "";
				const selections = (group.selections ?? [])
					.map((s) => `${s.quantity > 1 ? `${s.quantity}x ` : ""}${s.name}`)
					.join(", ");

				return selections ? `${groupPrefix}${selections}` : "";
			})
			.filter(Boolean)
			.join(" • ");
	};

	return (
		<SafeAreaProvider className="bg-white flex-row" style={{backgroundColor:"white"}}>
			<View className="flex-1 flex flex-row">
				<View className="flex-1 border-r-2 border-r-[rgba(75,75,100,.15)]">
					{/* top section */}
					<View className="p-8 border-b-0 border-b-[rgba(75,75,100,.15)]">
						<View className="flex flex-row gap-4 items-center mb-4">
							{/* Back button */}
							<BackButton onPress={() => router.dismissTo("/")}/>

							{/* Search bar */}
							<View className="flex-1 px-2.5 border-2 rounded-2xl border-[rgba(75,75,100,0.15)]">
								<TextInput
									className="text-fontColor text-xl font-semibold"
									onChangeText={setSearchText}
									value={searchText}
									placeholder="Search items..."
									placeholderTextColor={"rgba(75,75,100,0.5)"}
								/>
							</View>
						</View>

						{/* Categories */}
						<View className="">

							<FlatList
								ref={categoryScrollRef}
								className="overflow-hidden rounded-2xl"
								data={categoryTabs}
								horizontal={true}
								showsHorizontalScrollIndicator={false}
								keyExtractor={(c) => String(c.category_id)}
								renderItem={({ item: category, index }) => (
									<Pressable
										key={index}
										onPress={() => {
											setCurrentCategory(index);
											scrollToIndex(Math.max(index - 1, 0));
										}}
										className={twMerge(
											"p-4 px-6 mr-2 rounded-2xl",
											index == currentCategory ? "bg-primary" : "bg-secondaryBg",
										)}>
										<Text
											className={twMerge(
												"text-xl font-semibold",
												index == currentCategory
													? "text-primaryText"
													: "text-fontColor",
											)}>
											{category.name}
										</Text>
									</Pressable>
								)}
							/>
						</View>

					</View>

					{/* Items */}
					<FlatList
						ref={flatListRef}
						className="flex-1 p-8 bg-white"
						data={menu}
						renderItem={({ item: menuItem, index }) => {
							// break items into rows of 3 while filtering by search
							const menuItems = [];
							let curRow = [];
							for (let i = 0; i < menuItem.items.length; i++) {
								const itemNameLower = (menuItem.items as any)[
									i
								].name.toLowerCase();
								if (itemNameLower.includes(searchText.toLowerCase())) {
									curRow.push((menuItem.items as any)[i]);
								}

								if (
									curRow.length === 3 ||
									i === (menuItem.items as any).length - 1
								) {
									if (curRow.length > 0) menuItems.push(curRow);
									curRow = [];
								}
							}

							if ((currentCategory != 0 && currentCategory-1 != index) || menuItems.length == 0) return <></>

							return (
								<View key={index} className="mb-10">
									<Text className="text-4xl font-bold mb-4 ml-4 text-[rgba(75,75,100,1)]">
										{menuItem.name}
									</Text>
									{menuItems.map((row, rIndex) => (
										<View
											key={rIndex}
											className="flex-row justify-center gap-4 mb-4">
											<MenuItem
												itemVariant={row[0]}
												onPress={() =>
													router.push("/customization" as Href)
												}
											/>
											{row.length > 1 ? (
												<MenuItem
													itemVariant={row[1]}
													onPress={() =>
														router.push("/customization" as Href)
													}
												/>
											) : (
												<View className="flex-1" />
											)}
											{row.length > 2 ? (
												<MenuItem
													itemVariant={row[2]}
													onPress={() =>
														router.push("/customization" as Href)
													}
												/>
											) : (
												<View className="flex-1 p-[15px]" />
											)}
										</View>
									))}
								</View>
							);
						}}
					/>
				</View>

				{/* Cart */}
				<View className="p-4 w-1/4 pt-9">
					
						<FlatList
							data={cart.items}
							renderItem={({ item, index }) => (

								<>
									<TouchableOpacity
										onPress={() => {
											const base = (items as any[]).find((m) =>
												(m?.variants ?? []).some(
													(v: any) => v?.item_id === item.item_id,
												),
											);
											const variant = (base?.variants ?? []).find(
												(v: any) => v?.item_id === item.item_id,
											);

											if (base?.base_item_id && variant) {
												openEditItemModal(
													variant,
													base.base_item_id,
													item,
													index,
												);
												return;
											}
											console.warn(
												"[POS] Could not resolve variant/baseItemId for cart item",
												{ item_id: item.item_id },
											);
										}}>
									
										<View
											key={index}
											className="flex-row items-center justify-between w-full">

												{/* item information */}
												<View
													className="flex-1 gap-2 pr-3"
													style={{ minWidth: 0 }}>
													<View className="flex-row flex-wrap items-center gap-4">
														<Text
															className="text-xl text-fontColor font-semibold"
															style={{ flexShrink: 1 }}>
															{item.quantity} {item.name}
														</Text>
														<Text className="text-lg text-fontColor opacity-75 font-semibold">
															${((item.price * item.quantity) / 100).toFixed(2)}
														</Text>
													</View>
													{item.selections && item.selections.length > 0 && (
														<Text
															className="text-fontColor text-lg opacity-50"
															style={{ flexShrink: 1 }}>
															{selectionsToString(item.selections)}
														</Text>
													)}
												</View>

												<View className="shrink-0 pt-1">
													<EditPencil
														width={25}
														height={25}
														color={"rgb(75,75,100)"}
														strokeWidth={2}
													/>
												</View>
												

										</View>
									</TouchableOpacity>
									<View className="my-5 h-[2px] bg-[rgba(75,75,100,0.15)]"/>
								</>
							)}
						/>
					

					<View className="gap-2">
						{/* Customer button */}
						<TouchableOpacity
							className="bg-[#EBEBEB] p-5 rounded-[18px]"
							onPress={() =>
								openPhoneInputModal((c) => CartStore.getState().setCustomer(c))
							}>
							<Text className="text-xl text-[rgb(75,75,100)] font-semibold text-center">
								{hasCustomer ? customer.first_name : "Need phone number"}
							</Text>
						</TouchableOpacity>

						{/* Add Order & Pay button - creates order and navigates to payment */}
						<TouchableOpacity
							className={twMerge(
								" bg-accent flex-row justify-center items-center p-5 rounded-[18px] shadow-md",
								(cart.items.length === 0) && "opacity-50",
							)}
							onPress={()=>{router.push("/destination" as Href); //handleAddOrderAndPay()
							}}
							//disabled={cart.items.length === 0 || isCreatingOrder}
							>
							{isCreatingOrder ? (
								<ActivityIndicator color="white" />
							) : (
								<>
									<Text className="text-xl text-accentText font-semibold">Pay</Text>
									<Text className="text-xl text-accentText font-semibold ml-2.5">
										${(subtotal / 100).toFixed(2)}
									</Text>
								</>
							)}
						</TouchableOpacity>

						{/* Add Order button - creates order and goes back to orders */}
						<TouchableOpacity
							className={twMerge(
								"bg-primary flex-row justify-center items-center p-5 rounded-[18px] shadow-md",
								(cart.items.length === 0) && "opacity-50",
							)}
							onPress={()=>{router.push("/destination" as Href); //handleAddOrder()
							}}
							//disabled={cart.items.length === 0 || isCreatingOrder}
							>
							{isCreatingOrder ? (
								<ActivityIndicator color="white" />
							) : (
								<>
									<Text className="text-xl text-primaryText font-semibold">
										Add Order
									</Text>
									<Text className="text-xl text-primaryText font-semibold ml-2.5">
										${(subtotal / 100).toFixed(2)}
									</Text>
								</>
							)}
						</TouchableOpacity>
					</View>
				</View>
			</View>
		</SafeAreaProvider>
	);
}
