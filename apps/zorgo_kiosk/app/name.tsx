import { Link, router, useRouter } from "expo-router";
import { Image } from "./components/Image";
import {
	Text,
	View,
	TextInput,
	TouchableOpacity,
	TouchableHighlight,
	StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import NumpadKey from "./components/NumpadKey";
import NumberInputBox from "./components/NumberInputBox";
import { useState } from "react";
import useCartStore from "../app/store/cart";
import { Customer } from "./config/interfaces";

export default function Name() {
	const [firstName, setFirstName] = useState("");
	const [lastName, setLastName] = useState("");
	const router = useRouter();

	async function saveName() {
		useCartStore
			.getState()
			.setCustomer({
				...useCartStore.getState().workingOrder.customer,
				first_name: firstName,
				last_name: lastName,
			});
		useCartStore.getState().createCustomer();
		router.push("/menu");
	}

	return (
		<SafeAreaView className="flex-1 bg-white">
			<TouchableOpacity
				onPress={() => {
					router.dismissTo("/");
				}}
			>
				<View
					className="w-[60px] h-[60px] bg-fontColor rounded-[20px] justify-center items-center m-[10px]"
					style={styles.shadow}
				>
					<Image
						className="w-[30px] h-[30px]"
						source={require("./assets/images/back.png")}
					/>
				</View>
			</TouchableOpacity>

			<View className="flex-1 justify-evenly items-center">
				<View>
					<Text className="font-[600] text-fontColor text-[30px] mb-[40px]">
						We'll text you once your order is ready.
					</Text>

					<View className="flex-row">
						<TextInput
							placeholder="First Name"
							placeholderTextColor={"rgba(0,0,0,0.4)"}
							value={firstName}
							onChangeText={setFirstName}
							className="flex-1 bg-[rgb(240,240,240)] rounded-[20px] mr-[10px] p-[20px] text-[25px] text-fontColor"
						/>
						<TextInput
							placeholder="Last Name"
							placeholderTextColor={"rgba(0,0,0,0.4)"}
							value={lastName}
							onChangeText={setLastName}
							className="flex-1 bg-[rgb(240,240,240)] rounded-[20px] mr-[10px] p-[20px] text-[25px] text-fontColor"
						/>

						<TouchableOpacity
							className="bg-zorgoPurple rounded-[20px] p-[10px]"
							style={
								firstName.length == 0 || lastName.length == 0
									? { backgroundColor: "rgb(220,220,220)" }
									: styles.shadow
							}
							onPress={saveName}
						>
							<Image
								className="w-[50px] h-[50px]"
								source={require("./assets/images/check.png")}
							/>
						</TouchableOpacity>
					</View>
				</View>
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
