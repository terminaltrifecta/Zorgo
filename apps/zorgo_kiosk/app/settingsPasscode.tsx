import { useRouter } from "expo-router";
import { Image } from "@zorgo/shared/src/components/Image";
import { Text, View, TouchableOpacity, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import NumericInputPad from "./components/NumericInputPad";

// dummy data
const passcode = [1, 2, 3, 4]

export default function Index() {


    const router = useRouter();
    const handleSuccess = () => {
        router.push("/settings");
    }

    return (
        <SafeAreaView className="flex-1 bg-white">



            <TouchableOpacity onPress={() => { router.dismissTo("/") }}>
                <View className="w-[60px] h-[60px] bg-fontColor rounded-[20px] justify-center items-center m-[20px]" style={styles.shadow}>
                    <Image className="w-[30px] h-[30px]" source={require("./assets/images/back.png")} />
                </View>
            </TouchableOpacity>

            <View className="flex-1 justify-evenly items-center">

                {/* Display number*/}
                <View className="items-center">
                    <Text className="font-[600] text-fontColor text-[30px] mb-[40px]">Enter passcode to view settings.</Text>
                    <NumericInputPad numberOfInputs={4} correctSequence={passcode} onSuccess={handleSuccess} />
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