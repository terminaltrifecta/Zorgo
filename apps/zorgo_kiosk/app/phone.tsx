import { useRouter } from "expo-router";
import { Image } from "@zorgo/shared/src/components/Image";
import { Text, View, TouchableOpacity, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CartStore } from "@zorgo/shared";
import NumericInputPad from "./components/NumericInputPad";



export default function Index() {

    const router = useRouter();

    async function handleSuccess(input: string) {
        const phone = input;
        const customer = await CartStore.getState().getCustomer(phone);
        if (customer) {
            console.log("setting customer in phone.tsx", customer);
            CartStore.getState().setCustomer(customer);
            router.push("/menu");
        }
        else {
            CartStore.getState().setCustomer({ first_name: "", last_name: "", phone });
            router.push("/name");
        }
    }

    return (
        <SafeAreaView className="flex-1 bg-white">



            <TouchableOpacity onPress={() => { router.dismissTo("/") }}>
                <View className="w-[60px] h-[60px] bg-fontColor rounded-[20px] justify-center items-center m-[10px]" style={styles.shadow}>
                    <Image className="w-[30px] h-[30px]" source={require("./assets/images/back.png")} />
                </View>
            </TouchableOpacity>

            <View className="flex-1 justify-evenly items-center">

                {/* Display number*/}
                <View className="items-center">
                    <Text className="font-[600] text-fontColor text-[30px] mb-[40px]">We'll text you once your order is ready.</Text>
                    <NumericInputPad numberOfInputs={10} onSuccess={handleSuccess} />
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
        elevation: 10
    }
})