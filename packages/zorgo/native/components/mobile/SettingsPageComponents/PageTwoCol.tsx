import React from "react";
import { View, StyleSheet } from "react-native";

type PageTwoColProps = {
    left: React.ReactNode;
    right: React.ReactNode;
};

const PageTwoCol = ({ left, right }: PageTwoColProps) => {
    return (
        <View style={styles.container}>
            <View style={styles.left}>{left}</View>
            <View style={styles.right}>{right}</View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flexDirection: "row",
    },
    left: {
        width: "40%",
        paddingRight: 12,
    },
    right: {
        width: "60%",
        paddingLeft: 12,
    },
});

export default PageTwoCol;



