import { useRouter } from "expo-router";
import { Image } from "@zorgo/native/components/Image";
import {
	Text,
	View,
	TextInput,
	TouchableOpacity,
	StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useState } from "react";
import { CartStore } from "@zorgo";
import { NavArrowLeft } from "iconoir-react-native";


export default function Name() {


	const [firstName, setFirstName] = useState("");
	const router = useRouter();

	async function saveName() {
		CartStore.getState().setCustomer({
			...CartStore.getState().workingOrder.customer,
			first_name: firstName,
		});
		await CartStore.getState().createCustomer();
		router.push("/menu");
	}

	return (
		<SafeAreaView className="flex-1 bg-white">

			<TouchableOpacity onPress={() => {router.dismissTo("/")}}>
				<NavArrowLeft width={30} height={30} color="black"  strokeWidth={3} />
			</TouchableOpacity>

			<View className="flex-1 justify-center items-center">

				<Text className=" text-fontColor text-[40px] font-bold">What's your name?</Text>
				<Text className="text-fontColor text-2xl opacity-50 mb-10">It looks like you're new here!</Text>
				
				<View className="flex-row w-2/3">
					<TextInput
						placeholder="First Name"
						placeholderTextColor={"rgba(0,0,0,0.4)"}
						value={firstName}
						onChangeText={setFirstName}
						className="flex-1 bg-background rounded-2xl mr-2 p-5 text-2xl text-fontColor"
					/>

					<TouchableOpacity
						className={`bg-${firstName.length == 0 ? "background" : "primary"} rounded-2xl p-2 justify-center items-center aspect-square`}
						style={ firstName.length == 0 ? {} : styles.shadow}
						onPress={saveName}
					>
						<Image
							className="w-10 h-10"
							source={require("../../../assets/images/check.png")}
						/>
					</TouchableOpacity>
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
