import { View, Text, StyleSheet, TouchableOpacity, FlatList } from "react-native"
import React from "react"


interface NumberInputBoxProps {
  number:number
}

const NumberInputBox = (props: NumberInputBoxProps) => {


    return (
        <View className="bg-[rgb(235,235,235)] w-[30px] h-[30px] rounded-[20px] justify-center items-center m-[2px]">
            <Text className="text-fontColor text-[20px] font-[600] opacity-[.75]">{props.number != -1 ? props.number: ""}</Text>
        </View>
    )
}

export default NumberInputBox;