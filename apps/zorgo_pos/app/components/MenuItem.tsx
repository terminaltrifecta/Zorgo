import { ItemVariant } from "@zorgo/universal";
import { useState, useRef } from "react";
import { Pressable, Text, Animated, StyleSheet } from "react-native";

export interface MenuItemProps {
    itemVariant: ItemVariant;
    onPress: () => void;
}


export default function MenuItem({ itemVariant, onPress }: MenuItemProps) {
    const [isPressed, setIsPressed] = useState(false);
    const scaleAnim = useRef(new Animated.Value(1)).current;

    const pressIn = () => {
        setIsPressed(true);
        Animated.spring(scaleAnim, {
            toValue: 0.98,
            useNativeDriver: true,
            speed: 40,
            bounciness: 0,
        }).start();
    };

    const pressOut = () => {
        setIsPressed(false);
        Animated.spring(scaleAnim, {
            toValue: 1,
            useNativeDriver: true,
            speed: 40,
            bounciness: 0,
        }).start();
    };

    return (
        <Pressable
            onPress={onPress}
            onPressIn={pressIn}
            onPressOut={pressOut}
            android_ripple={{ color: "rgba(0,0,0,0.06)" }}
            style={[
                styles.menuItem,
                styles.shadow,
                isPressed && styles.menuItemPressed,
            ]}
        >
            <Animated.View style={{ transform: [{ scale: scaleAnim }], opacity: isPressed ? 0.92 : 1 }}>
                <Text style={{ fontSize: 20, color: "rgb(75,75,100)", fontWeight: 600 }}>{itemVariant.name}</Text>
            </Animated.View>
        </Pressable>
    )
}


const styles = StyleSheet.create({

    menuItem: {
        flex: 1,
        margin: 10,
        padding: 15,
        borderColor: "rgba(75,75,100,.1)",
        borderWidth: 2,
        borderRadius: 18,
        backgroundColor: "white"
    },

    menuItemPressed: {
        elevation: 2,
        shadowOffset: { width: 0, height: 1 },
        shadowRadius: 3,
    },

    shadow: {
        shadowColor: "rgba(75,75,100,.5)",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0,
        shadowRadius: 10,
        elevation: 10,
    },
})