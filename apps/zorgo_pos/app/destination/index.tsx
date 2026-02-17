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
import { Cutlery, ShoppingBag } from "iconoir-react-native";
import BackButton from "@zorgo/native/components/BackButton";

if (Platform.OS !== "web") {
	ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
}




export default function Index() {

	return (
		<SafeAreaProvider style={{backgroundColor:"white"}}>
			<View className="p-8 flex-1">
				<BackButton onPress={() => router.dismissTo("/menu")}/>
				
				<View className="flex-1 items-center justify-center">
					
					<View className="w-1/3 gap-4">
					
						<View className="mb-4">
							<Text className="text-4xl text-fontColor font-semibold text-center">Where are you eating?</Text>
						</View>

						
						<TouchableOpacity
							className="bg-white rounded-2xl p-4 flex flex-row items-center justify-center gap-4 border-2 border-[rgba(75,75,100,0.1)]"
							style={{elevation:5,shadowColor:"rgba(75,75,100,0.5)",}}
						>
							<Cutlery
								width={40}
								height={40}
								color={"rgb(75,75,100)"}
								strokeWidth={2}
							/>
							<Text className="text-2xl text-fontColor font-semibold">Dine in</Text>
							
						</TouchableOpacity>


			            <TouchableOpacity
							className="bg-white rounded-2xl p-4 flex flex-row items-center justify-center gap-4 border-2 border-[rgba(75,75,100,0.1)]"
							style={{elevation:5,shadowColor:"rgba(75,75,100,0.5)",}}
						>
							<ShoppingBag
								width={40}
								height={40}
								color={"rgb(75,75,100)"}
								strokeWidth={2}
							/>
							<Text className="text-2xl text-fontColor font-semibold">To Go</Text>
							
						</TouchableOpacity>

						
					</View>
				</View>

			</View>
		</SafeAreaProvider>
	);
	
	
}
