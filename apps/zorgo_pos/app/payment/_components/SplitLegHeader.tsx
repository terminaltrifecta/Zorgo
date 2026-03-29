import { View, Text } from "react-native";
import { SplitLeg } from "./SplitTypeSelector";

export default function SplitLegHeader({ legs, currentIndex }: { legs: SplitLeg[]; currentIndex: number }) {
    return (
        <View className="flex-row justify-center gap-2 mb-4">
            {legs.map((leg, i) => (
                <View
                    key={i}
                    className={`rounded-full px-3 py-1 border ${i < currentIndex
                        ? "bg-green-600 border-green-600"
                        : i === currentIndex
                            ? "bg-primary border-primary"
                            : "bg-lighterBg border-faintWhite"
                        }`}
                >
                    <Text className="text-white text-sm font-semibold">
                        {i < currentIndex ? "✓" : `$${(leg.amount / 100).toFixed(2)}`}
                    </Text>
                </View>
            ))}
        </View>
    );
}
