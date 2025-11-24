import React from "react";
import { View, StyleSheet } from "react-native";

const ScreenDivider = () => {
    return <View style={styles.divider} />;
};

const styles = StyleSheet.create({
    divider: {
        width: 1,
        backgroundColor: "rgba(0,0,0,0.08)",
        marginHorizontal: 12,
    },
});

export default ScreenDivider;


