import { View, Text, StyleSheet, TouchableOpacity, FlatList, Image } from "react-native"
import React from "react"


interface NumberInputBoxProps {
  number:number
}

const NumberInputBox = (props: NumberInputBoxProps) => {


    return (
        <View className="bg-[rgb(240,240,240)] w-[50px] h-[50px] rounded-[20px] justify-center items-center m-[2px]">
            <Text className="text-fontColor text-[30px] font-[600]">{props.number != -1 ? props.number: ""}</Text>
        </View>
    )
}

export default NumberInputBox;