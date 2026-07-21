import { View, Text } from "react-native";
import { Check, Xmark } from "iconoir-react-native";
import AnimatedButton from "./AnimatedButton";
import { BrandingStore } from "../../universal";
import { twMerge } from "tailwind-merge";

interface NumpadKeyProps {
    digit?: number;
    theme?: "light" | "dark";
    type?: "backspace" | "submit";
    disabled?: boolean;
    onPress: () => void;
}

const SIZE = 80;

export default function NumpadKey({
    digit,
    type,
    disabled,
    onPress,
    theme,
}: NumpadKeyProps) {
    if (!theme) {
        theme = "light";
    }
    const branding = BrandingStore((state) => state.branding);

    // Backspace key
    if (type === "backspace") {
        return (
            <AnimatedButton onPress={onPress}>
                <View className="rounded-xl overflow-hidden border-transparent border-2" style={{ margin: 5 }}>
                    <View
                        style={{
                            justifyContent: "center",
                            alignItems: "center",
                            width: SIZE,
                            height: SIZE,
                        }}
                    >
                        <Xmark
                            width={50}
                            height={50}
                            color={
                                theme === "dark" ? "white" : "rgb(75,75,100)"
                            }
                            strokeWidth={2}
                        />
                    </View>
                </View>
            </AnimatedButton>
        );
    }

    // Submit key
    if (type === "submit") {
        const handlePress = disabled ? () => { } : onPress;
        return (
            <AnimatedButton onPress={handlePress}>
                <View className="rounded-xl overflow-hidden border-transparent border-2" style={{ margin: 5 }}>
                    <View
                        className={disabled ? "opacity-0" : "bg-primary"}
                        style={{
                            justifyContent: "center",
                            alignItems: "center",
                            width: SIZE,
                            height: SIZE,
                        }}
                    >
                        <Check
                            width={30}
                            height={30}
                            color={branding?.primaryForeground}
                            strokeWidth={2.5}
                        />
                    </View>
                </View>
            </AnimatedButton>
        );
    }

    // Digit key (0-9)
    return (
        <AnimatedButton onPress={onPress}>
            <View
                className={twMerge(
                    "rounded-xl overflow-hidden border-transparet border-2",
                    theme === "dark" && "border-faintWhite",
                )}
                style={theme === "dark" ? { elevation: 10, margin: 5 } : {}}
            >
                <View
                    style={{
                        justifyContent: "center",
                        alignItems: "center",
                        backgroundColor:
                            theme === "dark"
                                ? "rgb(68,68,78)"
                                : "rgb(235,235,235)",
                        width: SIZE,
                        height: SIZE,
                    }}
                >
                    <Text
                        className={twMerge(
                            "text-fontColor text-[30px] font-[600]",
                            theme === "dark" && "text-white",
                        )}
                    >
                        {digit}
                    </Text>
                </View>
            </View>
        </AnimatedButton>
    );
}
