import { View, Text, StyleSheet, TouchableOpacity, FlatList } from "react-native"
import { Image } from "@zorgo/shared/src/components/Image";
import React from "react"


interface NumpadKeyProps {
    number: number
}

const NumpadKey = (props: NumpadKeyProps) => {

    // backspace
    if (props.number == -1) {
        return (
            <View style={{ justifyContent: "center", alignItems: "center", backgroundColor: "rgb(75,75,100)", width: 100, height: 100 }}>
                <Image className="w-[60px] h-[60px]" source={require("../assets/images/backspace.png")} />
            </View>
        );
    }

    // continue button
    if (props.number == 10) {
        return (
            <View style={{ justifyContent: "center", alignItems: "center", backgroundColor: "rgb(220,220,220)", width: 100, height: 100 }}>
                <Image className="w-[60px] h-[60px]" source={require("../assets/images/check.png")} />
            </View>
        );
    }

    if (props.number == 11) {
        return (
            <View style={{ justifyContent: "center", alignItems: "center", backgroundColor: "rgb(153,67,233)", width: 100, height: 100 }}>
                <Image className="w-[60px] h-[60px]" source={require("../assets/images/check.png")} />
            </View>
        );
    }

    // actual numbers

    return (
        <View style={{ justifyContent: "center", alignItems: "center", backgroundColor: "white", width: 100, height: 100 }}>
            <Text className="text-fontColor text-[30px] font-[600]">{props.number}</Text>
        </View>
    )
}

export default NumpadKey;