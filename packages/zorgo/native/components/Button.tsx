import React from "react";
import { Text, View, ViewStyle } from "react-native";
import { twMerge } from "tailwind-merge";
import AnimatedButton from "./AnimatedButton";

type ButtonType = "action" | "default" | "ghost" | "inverted";

interface ButtonProps {
    type?: ButtonType;
    label: string;
    onPress: () => void;
    loading?: boolean;
    disabled?: boolean;
    icon?: React.ReactNode;
    className?: string;
    style?: ViewStyle;
}

const variantClasses: Record<ButtonType, string> = {
    action: "bg-primary border-2 border-faintWhite",
    default: "bg-lighterBg border-2 border-faintWhite",
    ghost: "border-2 border-faintWhite",
    inverted: "bg-white border-2 border-faintWhite",
};

const baseClasses = "rounded-xl items-center justify-center p-4";

export default function Button({
    type = "default",
    label,
    onPress,
    loading = false,
    disabled = false,
    icon,
    className,
    style,
}: ButtonProps) {
    const isDisabled = disabled || loading;
    const displayLabel = loading ? "Please wait…" : label;

    const textSizeClass = type === "action" ? "text-2xl font-semibold" : "text-xl font-semibold";
    const textColorClass = type === "inverted" ? "text-primaryBg" : "text-white";

    const mergedClassName = twMerge(baseClasses, variantClasses[type], className);

    const content = icon ? (
        <View className="flex-row items-center gap-3">
            {icon}
            <Text className={`${textSizeClass} ${textColorClass}`}>{displayLabel}</Text>
        </View>
    ) : (
        <Text className={`${textSizeClass} ${textColorClass}`}>{displayLabel}</Text>
    );

    if (isDisabled) {
        return (
            <View className="opacity-50">
                <AnimatedButton
                    className={mergedClassName}
                    onPress={undefined}
                    style={style}
                >
                    {content}
                </AnimatedButton>
            </View>
        );
    }

    return (
        <AnimatedButton
            className={mergedClassName}
            onPress={onPress}
            style={style}
        >
            {content}
        </AnimatedButton>
    );
}
