import { SafeAreaView, StyleSheet, Text, TouchableOpacity, FlatList, View, TextInput, Image } from "react-native";
import { Link } from "expo-router";
import { useFonts, Poppins_400Regular, Poppins_600SemiBold, Poppins_800ExtraBold } from "@expo-google-fonts/poppins";
import { useState, useEffect } from "react"; 
import SidePanel from "./components/SidePanel";

const ZORGO_PURPLE = "rgb(153,67,233)";

export default function Index() {


  // load fonts
  let [fontsLoaded] = useFonts({
    Poppins_400Regular,
    Poppins_600SemiBold,
    Poppins_800ExtraBold,
  });

  return (

    
    

    <SafeAreaView style={styles.body}>
        <SidePanel current="Menu"/>
        <View style={styles.right}>
          <Text>Righ</Text>
        </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  body:{
    flex:1,
    flexDirection:"row"
  },
  right:{
    flex:3
  }
})
