import { View, Text } from "react-native";
import Button from "@zorgo/native/components/AnimatedButton";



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
                    <Button text="Add Printer" onPress={() => { }} />
                    <Button text="Add Printer" onPress={() => { }} />
                </View>
            </View>
        </View>
    )
}
