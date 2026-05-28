

import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { View, Text } from "react-native";

export default function Button({ text, onPress }: { text: string, onPress: () => void }) {
    return (
        <AnimatedButton
            className="bg-zirple-200 rounded-xl px-4 py-3 items-center justify-center"
            onPress={onPress}
            style={{ flex: 1 }}
        >
            <View className=" w-full">
                <Text className="text-white text-xl font-semibold text-center">
                    {text}
                </Text>
            </View>
        </AnimatedButton>
    )
}