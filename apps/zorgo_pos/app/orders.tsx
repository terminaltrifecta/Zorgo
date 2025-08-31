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
        <SidePanel current="Orders"/>
        <View style={styles.right}>
          <View style={{padding:30}}>

            <View style={styles.header}>
              <View style={styles.bar}></View>
              <Text style={styles.headerText}>Orders</Text>

              
            </View>

            <FlatList data={[1,2,3]} renderItem={({item,index}) => {
                return (<Text>hello</Text>);
              }}/>

          </View>
          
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
    flex:3,
  },

  header:{
    flexDirection:"row",
    alignItems:"center",
    marginBottom:20,
  },
  bar:{
    backgroundColor:ZORGO_PURPLE,
    height:30,
    width:4,
    borderRadius:20,
    marginTop:4,
    marginRight:10
  },
  headerText:{
    fontSize:24,
    fontWeight:700,
    color:"rgb(50,50,50)",
  },
})
