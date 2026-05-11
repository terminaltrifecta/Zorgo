import { View, Text } from "react-native";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";



export default function Header() {
    return (
        <View className=" w-full ">
            <View className=" h-[60] flex flex-row">
                <View className=" justify-center" style={{ flex: 1 }}>
                    <Text className="text-white text-[50px] font-semibold">
                        Printers
                    </Text>
                </View>
                <View className="flex flex-row gap-4" style={{ flex: 1 }}>

                    <AnimatedButton
                        className="bg-zirple-200 rounded-xl px-4 py-3 items-center justify-center">
                        <Text>
                            Action
                        </Text>
                    </AnimatedButton>
                </View>
            </View>
        </View>
    )
}
