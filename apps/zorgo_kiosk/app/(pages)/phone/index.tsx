import { useRouter } from "expo-router";
import { Image } from "@zorgo/native/components/Image";
import { Text, View, TouchableOpacity, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CartStore } from "@zorgo";
import { NumericInputPad } from "@zorgo/native/components";
import { NavArrowLeft } from "iconoir-react-native";
import useBrandingStore from "@zorgo/universal/store/BrandingStore";

export default function Index() {
	const backgroundText = useBrandingStore(
		(state) => state.branding?.background_text,
	);
	const router = useRouter();

	async function handleSuccess(input: string) {
		const phone = input;
		const customer = await CartStore.getState().getCustomer(phone);
		if (customer) {
			console.log("setting customer in phone.tsx", customer);
			CartStore.getState().setCustomer(customer);
			router.push("/menu");
		} else {
			CartStore.getState().setCustomer({
				first_name: "",
				last_name: "",
				phone,
			});
			router.push("/customerInfo/name");
		}
	}

	return (
		<SafeAreaView className="flex-1 bg-white">
			<TouchableOpacity
				className="m-8"
				onPress={() => {
					router.dismissTo("/");
				}}>
				<NavArrowLeft
					width={45}
					height={45}
					color={backgroundText}
					strokeWidth={3}
				/>
			</TouchableOpacity>

			<View className="flex-1 justify-evenly items-center">
				{/* Display number*/}
				<View className="items-center">
					<Text className=" text-fontColor text-[40px] font-bold">
						What's your number?
					</Text>
					<Text className="text-fontColor text-2xl opacity-50 mb-10">
						We'll remember you for next time!
					</Text>
					<NumericInputPad
						type="phone"
						maxLength={10}
						onSuccess={handleSuccess}
					/>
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
