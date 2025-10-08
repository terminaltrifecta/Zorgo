import { Link, useRouter } from "expo-router";
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from "./components/Image";
import { Text, View, TextInput, Pressable, TouchableOpacity, TouchableHighlight, StyleSheet, ScrollView, FlatList } from "react-native";
import { useState, useCallback, useRef } from "react";
import type { ViewToken } from "react-native";
import React from "react";
import { useGetMenu, useGetCategoryData } from "./store/slices/menu"
import { MenuItem, Category as MenuCategory } from "./config/interfaces"
import useCart from "./store/slices/cart";



// dummy data
const readers = ["Reader 1", "Reader 2", "Reader 3", "Reader 4"];

export default function Settings() {
    const router = useRouter();
    const [currentReader, setCurrentReader] = useState(0);


    let readerInfo; 
    if(currentReader == -1){
        readerInfo = (
            <>
                <Text className="text-[20px] text-[rgba(75,75,100,0.75)] text-center mb-[20px]">No reader connnected...</Text>
                <TouchableOpacity className="w-[500px] ml-auto mr-auto bg-zorgoPurple p-[20px] rounded-[20px]" style={styles.shadow} onPress={() => {setCurrentReader(-2)}}>
                    
                    <Text className="text-[25px] text-white font-semibold text-center">Discover new readers</Text>
                    
                </TouchableOpacity>

            </>
        )
    }
    else if(currentReader == -2){
        readerInfo = (
            <>
                <Text className="text-[20px] text-[rgba(75,75,100,0.75)] text-center mb-[20px]">Available Readers</Text>
                <View className="w-[500px] ml-auto mr-auto bg-[rgb(240,240,240)] p-[30px] pt-0 pb-0 rounded-[20px]">
                    {readers.map((item,index) => (
                        <TouchableOpacity className={" pt-[20px] pb-[20px] border-b-[rgba(0,0,0,0.1)] " + (index != readers.length-1 ? "border-b-[1px]":"border-b-[0px]")} onPress={() => setCurrentReader(index)}>
                            <Text className="text-[25px] text-fontColor font-semibold">{item}</Text>
                        </TouchableOpacity>
                    ))}
                </View>

            </>
        )
    }
    else{
        readerInfo = (
            <>
                <View className="w-[500px] ml-auto mr-auto flex-row justify-between items-center bg-[rgb(240,240,240)] p-[20px] rounded-[20px]">
                    
                    <Text className="text-[25px] text-fontColor font-semibold">{readers[currentReader]}</Text>
                    <TouchableOpacity className=" rounded-[10px]" onPress={() => {setCurrentReader(-1)}}>
                        <Text className="text-[25px] text-[rgba(75,75,100,0.5)] font-semibold">Disconnect</Text>
                    </TouchableOpacity>
                </View>

            </>
        )
    }

    
    return (
        <SafeAreaView className="flex-1 bg-white">

        

                <TouchableOpacity onPress={() => {router.dismissTo("/")}}>
                    <View className="w-[60px] h-[60px] bg-fontColor rounded-[20px] justify-center items-center m-[20px]" style={styles.shadow}>
                        <Image className="w-[30px] h-[30px]" source={require("./assets/images/back.png")}/>
                    </View>
                </TouchableOpacity>


                <ScrollView className="flex-1 bg-white">

                    <View className="flex-row items-center w-[500px] ml-auto mr-auto mb-[60px]">
                        <View className={"w-[80px] h-[80px] rounded-[30px] justify-center items-center mr-[20px]" + (currentReader >= 0 ? " bg-zorgoPurple":" bg-[rgb(220,220,220)]")} style={currentReader >= 0 ? styles.shadow : {}}>
                            <Image className="w-[50px] h-[50px]" source={require("./assets/images/bluetooth.png")}/>
                        </View>


                        <View className="flex-1">
                            <Text className="text-[35px] text-fontColor font-semibold w-[100%]">Paired Reader</Text>
                            <Text className="text-[20px] text-[rgba(75,75,100,0.75)] w-[100%]">View the currently paired reader or select a new one.</Text>
                        </View>

                        <View className="w-[0px]"></View>
                    </View>
                    {readerInfo}
                </ScrollView>

        </SafeAreaView>

    );
}

const styles = StyleSheet.create({
    shadow: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 10,
        elevation: 10
    }
})