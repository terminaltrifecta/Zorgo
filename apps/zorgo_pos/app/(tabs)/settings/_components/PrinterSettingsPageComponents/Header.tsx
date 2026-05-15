import { View, Text } from "react-native";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import usePrinterStore from "@zorgo/native/store/PrinterStore";



export default function Header() {
    const discoverPrinters = usePrinterStore((state) => state.discoverPrinters);

    return (
        <View className="w-full">
            <View className="min-h-[60px] flex-row items-center justify-between gap-4">
                <View className="justify-center flex-1">
                    <Text className="text-white text-4xl font-semibold">
                        Printers
                    </Text>
                    <Text className="text-white/60 text-lg">
                        Manage printer connections and receipt settings
                    </Text>
                </View>
                <View className="flex-row gap-4">

                    <AnimatedButton
                        onPress={() => void discoverPrinters()}
                        className="rounded-xl px-4 py-3 items-center justify-center"
                        innerStyle={{
                            backgroundColor: "rgba(255,255,255,0.08)",
                            borderWidth: 2,
                            borderColor: "rgba(255,255,255,0.2)",
                        }}
                    >
                        <Text className="text-white text-base font-bold">
                            Discover
                        </Text>
                    </AnimatedButton>
                </View>
            </View>
        </View>
    )
}
