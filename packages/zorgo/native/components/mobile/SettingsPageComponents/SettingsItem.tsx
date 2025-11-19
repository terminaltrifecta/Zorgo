import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ZORGO_PURPLE } from "../../../../universal/constants";

type SettingsItemProps = {
    id: string;
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    selected?: boolean;
    onPress?: () => void;
};

const SettingsItem = ({ label, icon, selected, onPress }: SettingsItemProps) => {
    return (
        <Pressable
            onPress={onPress}
            style={[styles.container, selected ? styles.containerSelected : undefined]}
        >
            <View style={styles.iconWrap}>
                <Ionicons
                    name={icon}
                    size={22}
                    color={selected ? "rgb(255,255,255)" : "rgb(80,80,80)"}
                />
            </View>
            <Text
                style={[styles.label, selected ? styles.labelSelected : undefined]}
                numberOfLines={1}
            >
                {label}
            </Text>
        </Pressable>
    );
};

const styles = StyleSheet.create({
    container: {
        backgroundColor: "rgb(255,255,255)",
        borderRadius: 14,
        paddingVertical: 10,
        paddingHorizontal: 12,
        marginBottom: 8,
        flexDirection: "row",
        alignItems: "center",
        elevation: 10,
    },
    containerSelected: {
        backgroundColor: ZORGO_PURPLE,
    },
    iconWrap: {
        width: 26,
        alignItems: "center",
        marginRight: 10,
    },
    label: {
        fontSize: 16,
        fontWeight: 600,
        color: "rgb(50,50,50)",
        flexShrink: 1,
    },
    labelSelected: {
        color: "rgb(255,255,255)",
        fontWeight: 700,
    },
});

export default SettingsItem;


