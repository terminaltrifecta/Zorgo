import { View, Text, Pressable } from "react-native";
import { theme } from "../../constants/theme";
import { Plus } from "lucide-react-native";

export default function PromotionsPage() {
    return (
        <View className="flex-1 gap-4">
            <Pressable className="self-start flex-row items-center gap-2 bg-white rounded-full p-3 px-4 pr-6">
                <Plus
                    color="rgba(0,0,0,1)"
                    strokeWidth={3}
                    width={25}
                    height={25}
                />
                <Text className="text-primaryBg text-xl font-semibold">
                    New Promotion
                </Text>
            </Pressable>

            <Pressable className="bg-lighterBg rounded-2xl">
                <View className="flex-row justify-between p-4 px-6">
                    <Text className="text-white text-xl font-medium">
                        Promotion Name
                    </Text>
                    <Text className="text-white text-lg opacity-75 font-semibold">
                        10% OFF
                    </Text>
                </View>
                <View className="bg-lightestBg">
                    <Text className="text-white text-lg opacity-75">
                        From MM/DD/YYYY to MM/DD/YYYY
                    </Text>
                </View>
            </Pressable>
        </View>
    );
}
