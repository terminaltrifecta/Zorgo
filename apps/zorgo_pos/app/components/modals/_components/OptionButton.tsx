import { memo, useCallback, useEffect, useState } from "react";
import { View, Text } from "react-native";
import * as Haptics from "expo-haptics";
import {
    OrderComponent,
    RuleItem,
    RuleComponent,
    ItemVariant,
} from "@zorgo/universal/interfaces";
import { twMerge } from "tailwind-merge";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { VariantPriceLabel } from "../../VariantPriceLabel";

interface OptionButtonProps {
    type: "ruleComponent" | "ruleItem" | "component" | "variant";
    onPress: () => void;
    toggled: boolean;
    ruleComponent?: RuleComponent;
    ruleItem?: RuleItem;
    orderComponent?: OrderComponent;
    variant?: ItemVariant;
    upcharge?: number;
    showRemoved?: boolean;
    disabled?: boolean;
}

/**
 * Unified button for every choosable tile in the customization modal — rule options,
 * default components, and variants. Selection reads as an accent border rather than a
 * background shift so it survives glare and viewing angle on a counter tablet.
 */
function OptionButton({
    type,
    onPress,
    toggled,
    ruleComponent,
    ruleItem,
    orderComponent,
    variant,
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
        Haptics.selectionAsync();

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

    const name =
        ruleComponent?.name ||
        ruleItem?.name ||
        orderComponent?.name ||
        variant?.name ||
        "";
    const displayUpcharge =
        upcharge ??
        ruleComponent?.upcharge_price ??
        ruleItem?.upcharge_price ??
        0;

    const isSelected = optimisticToggled && !optimisticRemoved;

    return (
        <View className="w-1/4 p-2">
            <AnimatedButton
                className={twMerge(
                    "rounded-xl p-4 border-2 min-h-[120px] justify-center",
                    isSelected
                        ? "bg-lighterBg border-primary"
                        : "bg-primaryBg border-faintWhite",
                    optimisticRemoved ? "opacity-70 border-dashed" : "",
                )}
                style={{ elevation: 10 }}
                onPress={handlePress}
                onPressIn={handlePressIn}
                toggled={isSelected}
                disabled={disabled}
            >
                <Text
                    className={twMerge(
                        "text-white text-xl",
                        optimisticRemoved ? "line-through opacity-80" : "",
                    )}
                >
                    {name}
                </Text>
                {variant ? (
                    <VariantPriceLabel
                        priceCents={variant.price}
                        displayPriceCents={variant.display_price}
                        tone="darkBg"
                    />
                ) : displayUpcharge > 0 ? (
                    <Text className="text-white text-base opacity-60">
                        +${(displayUpcharge / 100).toFixed(2)}
                    </Text>
                ) : null}
            </AnimatedButton>
        </View>
    );
}

export default memo(OptionButton);
