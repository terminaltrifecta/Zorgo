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
import { Cart } from "iconoir-react-native";
import BackButton from "@zorgo/native/components/BackButton";

if (Platform.OS !== "web") {
	ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
}


const RuleOption = ({option, onPress,selected}: {option: any, onPress: () => void, selected: boolean}) => {
	return (
		<Pressable
		    className={twMerge("flex-1 rounded-2xl bg-white p-4 px-6 justify-center border-2 border-[rgba(75,75,100,0.1)]", selected && "bg-secondaryBg border-secondaryBg")}
			onPress={onPress}
			style={selected?{}:{elevation:5,shadowColor:"rgba(75,75,100,0.5)"}}
		>
			<Text className={twMerge("text-fontColor font-semibold text-xl", selected && "")}>{option.name}</Text>
			{(option.price > 0) && 
			<Text className={twMerge("text-fontColor font-semibold text-lg opacity-50", selected && "")}>${(option.price/100).toFixed(2)}</Text>
			}
		</Pressable>
	)
}

const PlaceholderOption	= () =>	{
	return (
		<Pressable
		    className={"flex-1 rounded-2xl bg-white p-4 px-6 justify-center border-2 border-[rgba(75,75,100,0.1)] opacity-0"}
		>
			<Text className={"text-fontColor font-semibold text-xl"}>"AAA"</Text>
		</Pressable>
	)
}

const Incrementer = ({count,setCount}: {count: number, setCount: (count: number) => void}) => {
	return (
		<View className="flex-row items-center gap-4">
			<Pressable 
			    className="w-10 h-10 rounded-full items-center justify-center bg-white border-2 border-[rgba(75,75,100,0.1)]"
				onPress={() => setCount(count - 1)}
				style={{elevation:5,shadowColor:"rgba(75,75,100,0.5)"}}
			>
				<Text className="text-fontColor text-3xl font-bold">-</Text>
			</Pressable>

			<Text className="text-fontColor text-2xl font-bold">{count}</Text>

			<Pressable
			    className="w-10 h-10 rounded-full items-center justify-center bg-white border-2 border-[rgba(75,75,100,0.1)]"
				onPress={() => setCount(count + 1)}
				style={{elevation:5,shadowColor:"rgba(75,75,100,0.5)"}}
			>
				<Text className="text-fontColor text-2xl font-bold">+</Text>
			</Pressable>
		</View>
	)
}

export default function Index() {
	const variations = [{"name":"Variation 1","price":100},{"name":"Variation 2","price":200},{"name":"Variation 3","price":300}]
	const [variation, setVariation] = useState(-1);


	// dummy data
	const [count,setCount] = useState(1);
	const rules = [
		{
			"name":"base",
			"options":[{"name":"Option 1","price":0},{"name":"Option 2","price":200},{"name":"Option 3","price":300}, {"name":"Option 4","price":400}],
			"min":1,
			"max":1,
		},

		{
			"name":"toppings",
			"options":[{"name":"Toppings 1","price":0},{"name":"Toppings 2","price":200},{"name":"Toppings 3","price":300}, {"name":"Toppings 4","price":400}],
			"min":0,
			"max":4,
		},
	];

	const tempSelections: Record<string, any[]> = {};
	/*
	{
		"name of rule": [list of options that have been selected],
		i.e. "toppings":["Topping 1", "Topping 3"]
	}
	*/
	for (const rule of rules) {
		tempSelections[rule.name] = [];
	}
	const [selections, setSelections] = useState(tempSelections)

	const toggleSelection = (rule: string, option: string) => {
		if (selections[rule].includes(option)) {
			setSelections({...selections, [rule]: selections[rule].filter((o: string) => o !== option)})
		} else {
			setSelections({...selections, [rule]: [...selections[rule], option]})
		}
	}

	if (variation === -1) {
		return (
			<SafeAreaProvider style={{backgroundColor:"white"}}>
				<View className="p-8 flex-1">
					<BackButton onPress={() => router.dismissTo("/menu")}/>
					
					<View className="flex-1 items-center justify-center">
						
						<View className="w-1/3 gap-4">
						
							<View className="mb-4">
								<Text className="text-4xl text-fontColor font-semibold">Base Item Name</Text>
								<Text className="text-xl text-fontColor font-semibold opacity-75">Please select a variation.</Text>
							</View>

							{variations.map((variation, index) => (
								<TouchableOpacity 
									key={index} onPress={() => setVariation(index)}
									className="bg-white rounded-2xl p-4 flex flex-row items-center justify-between border-2 border-[rgba(75,75,100,0.1)]"
									style={{elevation:5,shadowColor:"rgba(75,75,100,0.5)",}}
								>
									<Text className="text-xl text-fontColor font-semibold">{variation.name}</Text>
									<Text className="text-xl text-fontColor font-semibold opacity-75">${(variation.price/100).toFixed(2)}</Text>
								</TouchableOpacity>
							))}
						</View>
					</View>

				</View>
			</SafeAreaProvider>
		);
	}
	
	return (
		<SafeAreaProvider style={{backgroundColor:"white"}}>
			<View className="p-8 flex-1">
				<BackButton onPress={() => {setVariation(-1); router.dismissTo("/menu")}}/>

				<View className="flex-1 w-[75%] mx-auto">


					{/* name and incrementer */}
					<View className="flex-row gap-8">
						<Text className="text-4xl text-fontColor font-semibold">Variation Name</Text>
						<Incrementer count={count} setCount={setCount}/>
					</View>

					<View className="h-[2px] bg-[rgb(75,75,100,0.15)] my-8"/>

					{/* rules */}


					<FlatList
						className="flex-1"
						data={rules}
						renderItem={({item:rule}) => {


							// break options into groups of 3, for sake of styling
							const optionRows = [];
							let curRow = [];
							for(let i = 0; i < rule["options"].length; i++){
								curRow.push(rule["options"][i]);
								if((i + 1) % 3 === 0){
									optionRows.push(curRow);
									curRow = [];
								}
							}
							if(curRow.length > 0){
								optionRows.push(curRow);
							}

							return (
								<>
								<View>

									<Text className="text-3xl text-fontColor font-semibold">Select {rule.name}</Text>
									<Text className="text-xl text-fontColor font-semibold opacity-75 mb-8">{(rule.min == rule.max) ? `Choose ${rule.min}` : `Choose ${rule.min} - ${rule.max}`}</Text>

									{optionRows.map((row,index) => (
										<View className="flex-row gap-4 mb-4" key={index}>

											<RuleOption
												option={row[0]}
												onPress={() => toggleSelection(rule.name, row[0].name)}
												selected={selections[rule.name].includes(row[0].name)}
											/>


											{row.length > 1 ?
											<RuleOption
												option={row[1]}
												onPress={() => toggleSelection(rule.name, row[1].name)}
												selected={selections[rule.name].includes(row[1].name)}
											/>
											: <PlaceholderOption/>}


											{row.length > 2 ?
											<RuleOption
												option={row[2]}
												onPress={() => toggleSelection(rule.name, row[2].name)}
												selected={selections[rule.name].includes(row[2].name)}
											/>
											: <PlaceholderOption/>}
											
										</View>
									))}
								</View>
								<View className="h-[2px] bg-[rgb(75,75,100,0.15)] my-8"/>
								</>

								
							)
						}
					}/>
					<Pressable
						className="bg-primary text-fontColor p-6 px-8 rounded-2xl mt-8 flex-row items-center justify-between"
						onPress={() => {setVariation(-1); router.dismissTo("/menu")}}
					>
						<View className="flex-row items-center gap-4">
							<Cart
								width={25}
								height={25}
								color={"white"}
								strokeWidth={2.5}
							/>
							<Text className="text-primaryText text-2xl font-semibold">Add to Cart</Text>
						</View>

						<Text className="text-primaryText text-2xl font-semibold">$100.00</Text>
						
					</Pressable>


				</View>
			</View>

				
		</SafeAreaProvider>
	);
}
