import React from "react";
import { Pressable, StyleProp, StyleSheet, ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Xmark } from "iconoir-react-native";

interface BackButtonProps {
    onPress: () => void;
    style?: StyleProp<ViewStyle>;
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
