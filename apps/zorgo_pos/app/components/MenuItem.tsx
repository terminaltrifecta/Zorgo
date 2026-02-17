import { ItemVariant } from "@zorgo/universal";
import { useState, useRef } from "react";
import { Pressable, Text, Animated, StyleSheet, View, TouchableOpacity } from "react-native";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";

export interface MenuItemProps {
    itemVariant: ItemVariant;
    onPress: () => void;
}


export default function MenuItem({ itemVariant, onPress }: MenuItemProps) {

    return (
        <View style={styles.menuItem}>
            <TouchableOpacity
                onPress={onPress}
                style={{flex:1}}
            >

                <Text style={{ fontSize: 20, color: "rgb(75,75,100)", fontWeight: 600 }}>{itemVariant.name}</Text>
            </TouchableOpacity>
        </View>
    )
}


const styles = StyleSheet.create({

    menuItem: {
        flex: 1,
        padding: 15,
        borderColor: "rgba(75,75,100,.1)",
        borderWidth: 2,
        borderRadius: 18,
        backgroundColor: "white",
        shadowColor:"rgba(75,75,100,0.5)",
        elevation:5,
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