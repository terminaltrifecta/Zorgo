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
import { SessionStore } from "@zorgo/native/store";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";

import {
	openEditItemModal,
	openVariantSelectionModal,
	openPhoneInputModal,
} from "../components/ModalMounter";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import { twMerge } from "tailwind-merge";
import { NavArrowLeft } from "iconoir-react-native";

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

	const [isCreatingOrder, setIsCreatingOrder] = useState(false);

	// Proceed to add order (extracted for reuse)
	const proceedToAddOrder = async () => {
		setIsCreatingOrder(true);
		try {
			await createPosOrder();
			CartStore.getState().resetOrder();
			SessionStore.getState().resetSession();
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
		setIsCreatingOrder(true);
		try {
			const orderId = await createPosOrder();
			CartStore.getState().resetOrder();
			SessionStore.getState().resetSession();
			router.push(`/payment?orderId=${orderId}` as Href);
		} catch (error) {
			console.error("Failed to create order:", error);
		} finally {
			setIsCreatingOrder(false);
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

	return (
		<SafeAreaProvider className="bg-white flex-row">
			<View className="flex-1 p-8 flex flex-row gap-4">
				<View className="flex-1">
					<View className="flex flex-row gap-4 items-center mb-4">
						{/* Back button */}
						<TouchableOpacity onPress={() => router.back()}>
							<NavArrowLeft
								width={32}
								height={32}
								strokeWidth={3}
								color={backgroundText}
							/>
						</TouchableOpacity>

						{/* Search bar */}
						<View className="flex-1 px-2.5 border-2 rounded-[18px] border-[rgba(75,75,100,0.15)]">
							<TextInput
								className="text-backgroundText text-xl p-4"
								onChangeText={setSearchText}
								value={searchText}
								placeholder="Search items..."
								placeholderTextColor={backgroundText}
							/>
						</View>
					</View>

					{/* Categories */}
					<View className="mb-4">
						<FlatList
							ref={categoryScrollRef}
							className="overflow-hidden rounded-[10px]"
							data={categories}
							horizontal={true}
							showsHorizontalScrollIndicator={false}
							renderItem={({ item: category, index }) => (
								<Pressable
									key={index}
									onPress={() => scrollToIndex(index)}
									className={twMerge(
										"p-4 mr-4 rounded-xl",
										index == currentCategory ? "bg-primary" : "bg-[#EBEBEB]",
									)}>
									<Text
										className={twMerge(
											"text-xl font-semibold",
											index == currentCategory
												? "text-primaryText"
												: "text-[rgb(75,75,100)]",
										)}>
										{category.name}
									</Text>
								</Pressable>
							)}
						/>
					</View>

					{/* Items */}
					<FlatList
						ref={flatListRef}
						className="flex-1"
						data={menu}
						viewabilityConfig={{ itemVisiblePercentThreshold: 50 }}
						onViewableItemsChanged={onViewableItemsChanged}
						onScrollToIndexFailed={(info) => {
							setTimeout(() => {
								flatListRef.current?.scrollToIndex({
									index: info.index,
									animated: true,
								});
							}, 50);
						}}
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

							return (
								<View key={index}>
									<Text className="text-4xl font-bold mt-2 mb-6 text-[rgb(75,75,100)]">
										{menuItem.name}
									</Text>
									{menuItems.map((row, rIndex) => (
										<View
											key={rIndex}
											className="flex-row justify-center ml-[-10px]">
											<MenuItem
												itemVariant={row[0]}
												onPress={() =>
													openVariantSelectionModal(
														(row[0] as any).base_item_id,
													)
												}
											/>
											{row.length > 1 ? (
												<MenuItem
													itemVariant={row[1]}
													onPress={() =>
														openVariantSelectionModal(
															(row[1] as any).base_item_id,
														)
													}
												/>
											) : (
												<View className="flex-1 m-[10px]" />
											)}
											{row.length > 2 ? (
												<MenuItem
													itemVariant={row[2]}
													onPress={() =>
														openVariantSelectionModal(
															(row[2] as any).base_item_id,
														)
													}
												/>
											) : (
												<View className="flex-1 m-[10px]" />
											)}
										</View>
									))}
								</View>
							);
						}}
					/>
				</View>

				{/* Cart */}
				<View className="px-8">
					
						<FlatList
							data={cart.items}
							renderItem={({ item, index }) => (
								<AnimatedButton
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
										className="flex-row gap-8 flex items-center">
										<View className="flex items-center">
											<View className="flex-row items-center gap-4">
												<Text className="text-xl text-backgroundText font-semibold">
													{item.name}
												</Text>
												<Text className="text-backgroundText font-semibold">
													${((item.quantity * item.price) / 100).toFixed(2)}
												</Text>
											</View>
											{item.selections && item.selections.length > 0 && (
												<Text className="text-backgroundText w-[200px]">
													{item.selections
														.map((selection) => selection.group_name)
														.join(", ")}
												</Text>
											)}
										</View>
										<Text className="text-xl text-backgroundText font-semibold">
											{item.quantity}
										</Text>
									</View>
								</AnimatedButton>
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
								{hasCustomer ? customer.first_name : "Add Customer"}
							</Text>
						</TouchableOpacity>

						{/* Add Order & Pay button - creates order and navigates to payment */}
						<TouchableOpacity
							className={twMerge(
								" bg-accent flex-row justify-center items-center p-5 rounded-[18px] shadow-md",
								(cart.items.length === 0) && "opacity-50",
							)}
							onPress={handleAddOrderAndPay}
							disabled={cart.items.length === 0 || isCreatingOrder}>
							<Text className="text-xl text-accentText font-semibold">Pay</Text>
							<Text className="text-xl text-accentText font-semibold ml-2.5">
								${(subtotal / 100).toFixed(2)}
							</Text>
						</TouchableOpacity>

						{/* Add Order button - creates order and goes back to orders */}
						<TouchableOpacity
							className={twMerge(
								"bg-primary flex-row justify-center items-center p-5 rounded-[18px] shadow-md",
								(cart.items.length === 0) && "opacity-50",
							)}
							onPress={handleAddOrder}
							disabled={cart.items.length === 0 || isCreatingOrder}>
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
