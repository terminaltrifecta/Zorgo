import { memo, useCallback, useEffect, useState } from "react";
import { View, Text } from "react-native";
import {
    OrderComponent,
    RuleItem,
    RuleComponent,
} from "@zorgo/universal/interfaces";
import { twMerge } from "tailwind-merge";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";

interface OptionButtonProps {
    type: "ruleComponent" | "ruleItem" | "component";
    onPress: () => void;
    toggled: boolean;
    ruleComponent?: RuleComponent;
    ruleItem?: RuleItem;
    orderComponent?: OrderComponent;
    upcharge?: number;
    showRemoved?: boolean;
    disabled?: boolean;
}

/**
 * Unified button component for rule options and default components.
 * Renders a uniform button that can be toggled (purple when active).
 */
function OptionButton({
    type,
    onPress,
    toggled,
    ruleComponent,
    ruleItem,
    orderComponent,
    upcharge,
    showRemoved = false,
    disabled = false,
}: OptionButtonProps) {
    const [optimisticToggled, setOptimisticToggled] = useState(toggled);
    const [optimisticRemoved, setOptimisticRemoved] = useState(showRemoved);

    useEffect(() => {
        setOptimisticToggled(toggled);
        setOptimisticRemoved(showRemoved);
    }, [showRemoved, toggled]);

    const handlePressIn = useCallback(() => {
        if (disabled) return;

        if (type === "component") {
            setOptimisticRemoved((removed) => !removed);
            setOptimisticToggled((current) => !current);
            return;
        }

        setOptimisticToggled((current) => !current);
    }, [disabled, type]);

    const handlePress = useCallback(() => {
        if (disabled) return;
        onPress();
    }, [disabled, onPress]);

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
            <AnimatedButton
                className={twMerge(
                    "rounded-xl p-8 border-2 border-faintWhite min-h-[120px] justify-center",
                    optimisticRemoved
                        ? "bg-primaryBg opacity-70 border-dashed"
                        : "bg-primaryBg",
                    optimisticToggled && !optimisticRemoved ? "bg-lighterBg" : "",
                    disabled ? "opacity-40" : "",
                )}
                style={{ elevation: 10 }}
                onPress={handlePress}
                onPressIn={handlePressIn}
                toggled={optimisticToggled && !optimisticRemoved}
            >
                <Text
                    className={twMerge(
                        "text-white text-xl",
                        optimisticRemoved ? "line-through opacity-80" : "",
                    )}
                >
                    {name}
                </Text>
                {displayUpcharge > 0 && (
                    <Text className="text-white text-xl opacity-50">
                        +${(displayUpcharge / 100).toFixed(2)}
                    </Text>
                )}
            </AnimatedButton>
        </View>
    );
}

export default memo(OptionButton);
