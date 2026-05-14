import { View, Text } from "react-native";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import usePrinterStore from "@zorgo/native/store/PrinterStore";



export default function Header() {
    const discoverPrinters = usePrinterStore((state) => state.discoverPrinters);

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
                        onPress={() => void discoverPrinters()}
                        className="bg-zirple-200 rounded-xl px-4 py-3 items-center justify-center">
                        <Text>
                            Discover
                        </Text>
                    </AnimatedButton>
                </View>
            </View>
        </View>
    )
}
