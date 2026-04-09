import { useState } from "react";
import { View, Text, Pressable } from "react-native";
import { twMerge } from "tailwind-merge";
import useCartStore from "@zorgo/universal/store/CartStore";
import { openCustomAmountModal } from "../../components/ModalMounter";

interface TipSelectionProps {
    subtotal: number; // in cents
}

export default function TipSelection({ subtotal }: TipSelectionProps) {
    const [tipPercent, setTipPercent] = useState(0); // Default to no tip
    const setTip = useCartStore((state) => state.setTip);

    // Convert subtotal from cents to dollars for display
    const subtotalDollars = subtotal / 100;

    const handleCustomTip = (tipAmount: number) => {
        const tipAmountCents = Math.round(tipAmount * 100);
        const percent = tipAmount / subtotalDollars;
        setTipPercent(percent);
        setTip(tipAmountCents);
    };

    const confirmTip = (percent: number, tipAmountCents?: number) => {
        setTipPercent(percent);
        // Calculate tip amount in cents if not provided
        const tipCents = tipAmountCents ?? Math.round(subtotal * percent);
        setTip(tipCents);
    };

    const tipOptions = [
        { percent: 0.2, label: "20%" },
        { percent: 0.15, label: "15%" },
        { percent: 0.1, label: "10%" },
    ];

    return (
        <>
            <Text className="text-white text-center text-2xl opacity-75">
                Choose an amount to tip.
            </Text>
            <View className="flex-row justify-center gap-3 w-3/4 mx-auto">
                {tipOptions.map((option) => (
                    <Pressable
                        key={option.percent}
                        onPress={() => confirmTip(option.percent)}
                        className={twMerge(
                            "flex-1 bg-primaryBg rounded-xl py-8 border-2 border-faintWhite items-center justify-center",
                            tipPercent === option.percent && "bg-lighterBg",
                        )}
                        style={{ elevation: 10 }}
                    >
                        <Text className="text-3xl font-semibold text-white">
                            {option.label}
                        </Text>
                        <Text className="text-2xl text-white opacity-50">
                            ${(subtotalDollars * option.percent).toFixed(2)}
                        </Text>
                    </Pressable>
                ))}

                <Pressable
                    onPress={() =>
                        openCustomAmountModal(
                            handleCustomTip,
                            "Enter tip amount...",
                        )
                    }
                    className={twMerge(
                        "flex-1 bg-primaryBg rounded-xl py-8 border-2 border-faintWhite items-center justify-center",
                        ![0.2, 0.15, 0.1, 0].includes(tipPercent) &&
                            "bg-lighterBg",
                    )}
                    style={{ elevation: 10 }}
                >
                    <Text className="text-3xl font-semibold text-white">
                        Custom
                    </Text>
                    {![0.2, 0.15, 0.1, 0].includes(tipPercent) && (
                        <Text className="text-2xl text-white opacity-50">
                            ${(subtotalDollars * tipPercent).toFixed(2)}
                        </Text>
                    )}
                </Pressable>
            </View>
        </>
    );
}
