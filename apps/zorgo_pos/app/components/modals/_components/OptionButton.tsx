import { View, Text, StyleSheet, Pressable } from "react-native";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import {
    OrderComponent,
    RuleItem,
    RuleComponent,
} from "@zorgo/universal/interfaces";
import { twMerge } from "tailwind-merge";

interface OptionButtonProps {
    type: "ruleComponent" | "ruleItem" | "component";
    onPress: () => void;
    toggled: boolean;
    ruleComponent?: RuleComponent;
    ruleItem?: RuleItem;
    orderComponent?: OrderComponent;
    upcharge?: number;
    showRemoved?: boolean;
}

/**
 * Unified button component for rule options and default components.
 * Renders a uniform button that can be toggled (purple when active).
 */
export default function OptionButton({
    type,
    onPress,
    toggled,
    ruleComponent,
    ruleItem,
    orderComponent,
    upcharge,
    showRemoved = false,
}: OptionButtonProps) {
    // Determine the name based on type
    const name =
        ruleComponent?.name || ruleItem?.name || orderComponent?.name || "";
    const displayUpcharge =
        upcharge ??
        ruleComponent?.upcharge_price ??
        ruleItem?.upcharge_price ??
        0;

    return (
        <View className="w-[25%] p-2">
            <Pressable
                className={twMerge(
                    "bg-primaryBg rounded-xl p-8 border-2 border-faintWhite",
                    toggled ? "bg-lighterBg" : "",
                )}
                style={{ elevation: 10 }}
                onPress={onPress}
            >
                <Text className="text-white text-xl">{name}</Text>
                {displayUpcharge > 0 && (
                    <Text className="text-white text-xl opacity-50">
                        +${(displayUpcharge / 100).toFixed(2)}
                    </Text>
                )}
            </Pressable>
        </View>
    );
}
