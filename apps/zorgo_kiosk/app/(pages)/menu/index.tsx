import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "@zorgo/native/components/Image";
import {
	Text,
	View,
	TextInput,
	StyleSheet,
	FlatList,
	Pressable,
} from "react-native";
import { useState, useRef, useMemo } from "react";
import React from "react";
import { MenuItem, Category, CartStore, MenuStore } from "@zorgo";
import { SessionStore } from "@zorgo/native/store";
import CategorySection from "../../../components/menu/category";
import { twMerge } from "tailwind-merge";
import { NavArrowLeft } from "iconoir-react-native";


export default function Name() {


	const router = useRouter();
	//pulls real menu data from zustand and combines it with the categories


	const menu: MenuItem[] = MenuStore((state) => state.items);
	const categories: Category[] = MenuStore((state) => state.categories);
	const customer = CartStore((state) => state.workingOrder.customer);

	/* for when shiloh's auth is working
	const menu: MenuItem[] = mockMenu;
	const categories: Category[] = mockCategories;
	const customer = mockCustomer;*/

	const [search, setSearch] = useState("");
	const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);

	const flatListRef = useRef<FlatList<any>>(null);
	const categoryScrollRef = useRef<FlatList<any>>(null);
	const categoryPositions = useRef<{ [key: number]: number }>({});
	const cartItems = CartStore((state) => state.workingOrder.items);

	const items = useMemo(() => {
		if (search == null || search == "") {
			return menu;
		} else {
			return menu.filter((item: MenuItem) => {
				// shows if its in the base item name
				return item.name.toLowerCase().includes(search.toLowerCase());
			});
		}
	}, [search, menu]);

	const itemsByCategoryId = useMemo(() => {
		const map = new Map<number, MenuItem[]>();
		for (const it of items) {
			const id = (it as any).category_id as number | undefined;
			if (typeof id !== "number") continue;
			const arr = map.get(id);
			if (arr) arr.push(it);
			else map.set(id, [it]);
		}
		return map;
	}, [items]);

	const displayedCategories = useMemo(() => {
		if (selectedCategoryId == null) return categories;
		return categories.filter((c) => c.category_id === selectedCategoryId);
	}, [categories, selectedCategoryId]);

	// (debug instrumentation removed)

	const getTotalItemCount = () => {
		return cartItems.reduce((total, item) => total + item.quantity, 0);
	};

	return (
		<SafeAreaView className="flex-1 bg-white">
			{/* top navbar */}
			<View className="flex flex-col p-8 gap-y-4 border-b-2 border-b-[rgba(75,75,100,0.15)]">
				<View className="flex flex-row justify-between align-middle py-4">

					<Text className="text-5xl text-fontColor font-bold">
						Welcome back,
						<Text className="text-primary">
							{" " + customer?.first_name}
						</Text>
					</Text>


					{/* restart button */}
					<Pressable
						className="w-12 h-12 rounded-xl"
						onPress={() => {
							router.dismissTo("/");
							CartStore.getState().resetOrder();
							SessionStore.getState().resetSession();
						}}
					>
						<NavArrowLeft width={30} height={30} color="black" strokeWidth={3} />
					</Pressable>
				</View>

				<View className="flex-row items-center justify-center">
					{/* search bar*/}
					<TextInput
						placeholder="Search items..."
						placeholderTextColor={"rgba(0,0,0,0.4)"}
						value={search}
						onChangeText={setSearch}
						className="flex-1 bg-white rounded-2xl pl-5 text-xl text-fontColor border-2 border-[rgba(75,75,100,0.15)]"
					/>
				</View>

				{/* Category selector */}
				<FlatList
					ref={categoryScrollRef}
					horizontal={true}
					data={[{ category_id: -1, name: "All" } as any, ...categories]}
					keyExtractor={(c: any) => String(c.category_id)}
					onScrollToIndexFailed={(info) => {
						// Handle scroll failure gracefully (e.g., when list hasn't fully rendered)
						const wait = new Promise((resolve) => setTimeout(resolve, 100));
						wait.then(() => {
							categoryScrollRef.current?.scrollToIndex({
								index: info.index,
								animated: true,
								viewPosition: 0,
							});
						});
					}}
					renderItem={({ item, index }) => {
						const isAll = (item as any).category_id === -1;
						const isSelected = isAll
							? selectedCategoryId == null
							: selectedCategoryId === (item as any).category_id;
						return (
							<Pressable
								key={index}
								className={twMerge(
									"rounded-2xl p-4 gap-4 mr-4 justify-center",
									isSelected ? " bg-fontColor" : " bg-background"
								)}
								onPress={() => {
									if (isAll) {
										setSelectedCategoryId(null);
										return;
									}
									const id = (item as any).category_id as number;
									setSelectedCategoryId((prev) => (prev === id ? null : id));
								}}
							>
								<Text
									className={
										"font-semibold text-xl" +
										(isSelected ? " text-white" : " text-fontColor")
									}
								>
									{item.name}
								</Text>
							</Pressable>
						);
					}}
				/>
			</View>

			{/* iterates through each category */}
			<FlatList
				ref={flatListRef}
				className="p-8 pt-8 flex flex-col"
				viewabilityConfig={{ itemVisiblePercentThreshold: 50 }}
				onViewableItemsChanged={() => { }}
				data={displayedCategories}
				keyExtractor={(cat) => String(cat.category_id)}
				removeClippedSubviews={true}
				initialNumToRender={3}
				maxToRenderPerBatch={4}
				windowSize={7}
				renderItem={({ item: cat, index }) => {
					const categoryItems = (itemsByCategoryId.get(cat.category_id) ?? []) as MenuItem[];

					if (categoryItems.length <= 0) {
						return null;
					}

					return (
						<View className="mb-16">
							<CategorySection
								key={cat.category_id}
								category={cat}
								items={categoryItems}
							/>
						</View>
					);
				}}
			/>

			{/* bottom view */}
			<View className="p-8 gap-4 w-full flex flex-row">
				<Pressable
					onPress={() => router.push("/cart")}
					style={{ elevation: 5 }}
					className="w-full h-24 bg-primary p-6 px-12 rounded-3xl flex justify-between items-center flex-row gap-6"
				>
					<View className="flex-row items-center gap-4">
						<Image
							source={require("../../../assets/images/cart.png")}
							className="h-8 w-8"
						/>
						<Text className="text-white text-2xl font-bold">View Cart</Text>
					</View>
					<Text className="text-white text-2xl font-bold">
						{getTotalItemCount()} items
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
		shadowOpacity: 0,
		shadowRadius: 10,
		elevation: 10,
	},
});
