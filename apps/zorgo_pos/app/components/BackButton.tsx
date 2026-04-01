import React from "react";
import { Pressable, StyleProp, StyleSheet, ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Xmark } from "iconoir-react-native";

interface BackButtonProps {
    onPress: () => void;
    /**
     * Optional extra styles for the button container.
     * Positioning/zIndex are handled internally so it stays top-right.
     */
    style?: StyleProp<ViewStyle>;
    /**
     * Optional offsets (in dp) from the safe-area-adjusted top/right.
     */
    topOffset?: number;
    rightOffset?: number;
}

export default function BackButton(props: BackButtonProps) {
    const insets = useSafeAreaInsets();
    const topOffset = 12;
    const rightOffset = 12;

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={props.onPress}
            hitSlop={12}
            style={[
                styles.button,
                {
                    top: topOffset + insets.top,
                    right: rightOffset + insets.right,
                },
                props.style,
            ]}
        >
            <Xmark color={"white"} strokeWidth={2} width={30} height={30} />
        </Pressable>
    );
}

const styles = StyleSheet.create({
    button: {
        padding: 10,
        position: "absolute",
        zIndex: 9999,
        alignItems: "center",
        justifyContent: "center",
    },
});
