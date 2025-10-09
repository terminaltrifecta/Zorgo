import { Link, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "./components/Image";
import {
	Text,
	View,
	TextInput,
	Pressable,
	TouchableOpacity,
	TouchableHighlight,
	StyleSheet,
	ScrollView,
	FlatList,
} from "react-native";
import { useState, useCallback, useRef } from "react";
import type { ViewToken } from "react-native";
import React from "react";
import { useGetMenu, useGetCategoryData } from "./store/menu";
import {
	MenuItem,
	Category as MenuCategory,
	OrderItem,
} from "./config/interfaces";
import useCart from "./store/slices/cart";

export default function Cart() {
	const router = useRouter();
	const cartItems = useCart((state) => state.workingOrder.items);
	const updateItemInCart = useCart((state) => state.updateItemInCart);
	const removeItemFromCart = useCart((state) => state.removeItemFromCart);

	const adjustCount = (index: number, adjust: number) => {
		const item = cartItems[index];
		const newQuantity = item.quantity + adjust;

		if (newQuantity <= 0) {
			removeItemFromCart(item);
		} else {
			updateItemInCart({ ...item, quantity: newQuantity }, index);
		}
	};

	const formatSelections = (item: OrderItem): string => {
		if (!item.selections || item.selections.length === 0)
			return "No customizations";

		return item.selections
			.map((ruleSelection) => {
				const selections = ruleSelection.selections
					.map((s) => `${s.quantity > 1 ? `${s.quantity}x ` : ""}${s.type}`)
					.join(", ");
				return selections;
			})
			.join(" • ");
	};

	const calculateItemTotal = (item: OrderItem): number => {
		let total = item.price || 0;
		item.selections?.forEach((ruleSelection) => {
			ruleSelection.selections.forEach((s) => {
				total += s.upcharge * s.quantity;
			});
		});
		return total * item.quantity;
	};

	const calculateCartTotal = (): number => {
		return cartItems.reduce(
			(sum: number, item: OrderItem) => sum + calculateItemTotal(item),
			0
		);
	};

	return (
		<SafeAreaView className="flex-1 bg-white">
			{/* top navbar */}
			<View className="p-[20px] bg-zorgoPurple  border-b-[1px] border-b-white flex-row">
				<TouchableOpacity
					onPress={() => {
						router.dismissTo("/menu");
					}}
				>
					<View
						className="w-[60px] h-[60px] bg-fontColor rounded-[20px] justify-center items-center"
						style={styles.shadow}
					>
						<Image
							className="w-[30px] h-[30px]"
							source={require("./assets/images/back.png")}
						/>
					</View>
				</TouchableOpacity>

				<Text className="ml-[5px] text-[35px] text-white font-bold text-center flex-1">
					Shopping Cart
				</Text>

				<View className="w-[60px]"></View>
			</View>

			{/* the items in cart */}

			<FlatList
				className="flex-1 m-auto w-[100%] p-[50px]"
				data={cartItems}
				renderItem={({ item, index }) => {
					return (
						<View
							className={
								"flex-row items-center overflow-visible p-[20px] pb-[30px] pt-[30px] border-b-[4px] " +
								(index != cartItems.length - 1
									? "border-b-[rgba(0,0,0,0.1)]"
									: "border-b-[rgba(0,0,0,0.0)]")
							}
						>
							<View
								className="rounded-[20px] overflow-hidden"
								style={styles.shadow}
							>
								<Image
									className="w-[180px] h-[180px] "
									source={require("./assets/images/placeholder-item.png")}
								/>
							</View>

							<View className="flex-1 ml-[40px] mr-[10px]">
								<Text className=" text-fontColor text-[30px] font-semibold">
									{item.name}
								</Text>
								<Text className=" text-[rgba(75,75,100,0.75)] text-[20px] mt-[5px] mb-[10px]">
									{formatSelections(item)}
								</Text>
								<Text className=" text-[rgba(75,75,100,0.75)] text-[22px] font-semibold">
									${(calculateItemTotal(item) / 100).toFixed(2)}
								</Text>
							</View>

							<View className="flex-row bg-[rgb(240,240,240)] p-[10px] items-center rounded-[20px]">
								<TouchableOpacity
									onPress={() => {
										adjustCount(index, -1);
									}}
								>
									<Image
										source={
											item.quantity == 1
												? require("./assets/images/trash.png")
												: require("./assets/images/minus.png")
										}
										className="w-[25px] h-[25px]"
									/>
								</TouchableOpacity>

								<Text className="text-[25px] ml-[20px] mr-[20px] font-semibold text-fontColor">
									{item.quantity}
								</Text>

								<TouchableOpacity
									onPress={() => {
										adjustCount(index, 1);
									}}
								>
									<Image
										source={require("./assets/images/plus.png")}
										className="w-[25px] h-[25px]"
									/>
								</TouchableOpacity>
							</View>
						</View>
					);
				}}
			/>

			{/* footer */}
			<View className="p-[20px]  border-t-2 border-[rgb(0,0,0,0.0)]">
				<TouchableOpacity
					onPress={() => router.push("/payment")}
					className="flex-row justify-between p-[20px] pl-[40px] pr-[40px] bg-zorgoPurple w-[80%] m-auto rounded-[20px]"
					style={styles.shadow}
				>
					<View className="flex-row itmes-center">
						<Image
							className="w-[40px] h-[40px] mr-[10px]"
							source={require("./assets/images/dollar.png")}
						/>
						<Text className="text-white text-[25px] font-semibold">
							Proceed to Payment
						</Text>
					</View>

					<Text className="text-white text-[25px] font-semibold">${(calculateCartTotal() / 100).toFixed(2)}</Text>
				</TouchableOpacity>
			</View>
		</SafeAreaView>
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
