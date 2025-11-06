import React from "react";
import { View, StyleSheet } from "react-native";
import ScreenDivider from "./ScreenDivider";

type SettingsLayoutProps = {
    left: React.ReactNode;
    right: React.ReactNode;
};

const SettingsLayout = ({ left, right }: SettingsLayoutProps) => {
    return (
        <View style={styles.container}>
            {left}
            <ScreenDivider />
            <View style={styles.right}>{right}</View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flexDirection: "row",
        alignItems: "stretch",
        flex: 1,
    },
    right: {
        flex: 1,
        paddingLeft: 12,
    },
});

export default SettingsLayout;


