import { Link, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "@zorgo/native/components/Image";
import {
	Text,
	View,
	TouchableOpacity,
	StyleSheet,
	FlatList,
	Pressable,
} from "react-native";
import React, { useMemo, useState } from "react";
import { CartStore, OrderItem } from "@zorgo";
import { calculateItemPrice } from "@zorgo/universal/utils/priceUtils";
import { mockCartItems } from "../../../lib/mockCartItems";
import { NavArrowLeft, Cart as CartIcon } from "iconoir-react-native";
import useBrandingStore from "@zorgo/universal/store/BrandingStore";

export default function Cart() {
	const router = useRouter();
	const backgroundText = useBrandingStore(
		(state) => state.branding?.background_text,
	);
	const cartItems = CartStore((state) => state.workingOrder.items);
	const removeItem = CartStore((state) => state.removeItem);
	const updateItem = CartStore((state) => state.updateItem);

	/* for when shiloh's auth is working
	const [cartItems, setCartItems] = useState<OrderItem[]>(mockCartItems);

	const removeItem = (index: number) => {
		setCartItems((prev) => prev.filter((_, i) => i !== index));
	};

	const updateItem = (item: OrderItem, index: number) => {
		setCartItems((prev) => {
			const updated = [...prev];
			updated[index] = item;
			return updated;
		});
	};*/

	const total = useMemo(() => {
		return cartItems.reduce(
			(total, item) => total + calculateItemPrice(item),
			0,
		);
	}, [cartItems]);

	function adjustCount(index: number, adjust: number) {
		const item = cartItems[index];
		const newQuantity = item.quantity + adjust;

		if (newQuantity <= 0) {
			removeItem(index);
		} else {
			updateItem({ ...item, quantity: newQuantity }, index);
		}
	}

	function formatSelections(item: OrderItem): string {
		const originalComponents = item.components
			?.filter((component) => component.quantity_servings > 0)
			.map((component) => component.name);

		const selectionComponents = item.selections
			?.map((selection) => selection.selections.map((s) => s.name))
			.flat();

		const totalComponents =
			originalComponents?.concat(selectionComponents || []) || [];

		return totalComponents.sort((a, b) => a.localeCompare(b)).join(", ");
	}

	return (
		<SafeAreaView className="flex-1 bg-white p-10">
			<View className="flex flex-row justify-between align-middle items-center py-4">
				<Text className="text-5xl text-backgroundText font-bold">Cart</Text>

				{/* restart button */}
				<Pressable
					className="w-12 h-12 rounded-xl"
					onPress={() => {
						router.back();
						CartStore.getState().resetOrder();
					}}>
					<NavArrowLeft width={30} height={30} color="black" strokeWidth={3} />
				</Pressable>
			</View>

			<View className="flex-1 overflow-auto h-full my-8">
				{/* the items in cart */}

				{cartItems.length === 0 && (
					<View className="flex flex-col bg-white pt-4">
						<Text className="text-fontColor text-4xl">No items in cart</Text>
					</View>
				)}

				<FlatList
					className="border-0 border-[rgba(75,75,100,0.15)] rounded-2xl bg-background"
					data={cartItems}
					renderItem={({ item, index }) => {
						return (
							<View
								className={
									" flex-row items-center py-8 gap-12 border-b-2 border-b-[rgba(75,75,100,0.15)]"
								}>
								<View className="flex-1">
									<Text className=" text-fontColor text-2xl font-semibold">
										{item.name}
									</Text>
									<Text className=" text-fontColor text-xl opacity-75 mb-2">
										{formatSelections(item)}
									</Text>
									<Text className=" text-fontColor text-xl font-semibold opacity-75">
										${(calculateItemPrice(item) / 100).toFixed(2)}
									</Text>
								</View>

								{/* right side */}
								<View className="flex flex-col justify-between items-center gap-4">
									{/* edit item */}
									<Pressable
										onPress={() =>
											router.push(
												`/itemCustomization?item_id=${item.item_id}&edit=true&item_index=${index}`,
											)
										}
										className="self-end w-12 aspect-square rounded-xl justify-center items-center">
										<Image
											source={require("../../../assets/icons/pencil.png")}
											className="w-8 h-8"
										/>
									</Pressable>

									{/* quantity selector */}
									<View className="flex-row p-2 items-center rounded-xl">
										<TouchableOpacity
											onPress={() => {
												adjustCount(index, -1);
											}}>
											<Image
												source={
													item.quantity == 1
														? require("../../../assets/images/trash.png")
														: require("../../../assets/images/minus.png")
												}
												className="w-[25px] h-[25px]"
											/>
										</TouchableOpacity>

										<Text className="text-xl ml-[20px] mr-[20px] font-semibold text-fontColor">
											{item.quantity}
										</Text>

										<TouchableOpacity
											onPress={() => {
												adjustCount(index, 1);
											}}>
											<Image
												source={require("../../../assets/images/plus.png")}
												className="w-[25px] h-[25px]"
											/>
										</TouchableOpacity>
									</View>
								</View>
							</View>
						);
					}}
				/>

				{/* pricing info */}
				<View className="flex flex-col bg-white pt-4 mt-4">
					<Text className="text-fontColor text-xl font-semibold opacity-75">
						Subtotal: ${(total / 100).toFixed(2)}
					</Text>
					<Text className="text-fontColor text-xl font-semibold opacity-75">
						Tax: ${((total * 0.06) / 100).toFixed(2)}
					</Text>
					<Text className="text-fontColor text-3xl mt-4 font-bold">
						Total: ${((total * 1.06) / 100).toFixed(2)}
					</Text>
				</View>
			</View>

			{/* bottom view */}
			<View className="gap-4 w-full flex flex-row">
				<Pressable
					onPress={() => router.push("/customerInfo/orderType")}
					style={{ elevation: 5 }}
					className="h-24 w-full bg-primary p-6 px-12 rounded-3xl flex justify-center items-center flex-row gap-6">
					<Image
						source={require("../../../assets/images/dollar.png")}
						className="h-8 w-8"
					/>
					<Text className="text-white text-2xl font-bold">
						Proceed to Payment
					</Text>
				</Pressable>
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
