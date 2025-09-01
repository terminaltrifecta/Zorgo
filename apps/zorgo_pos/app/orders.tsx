import { SafeAreaView, StyleSheet, Text, TouchableOpacity, FlatList, View, TextInput, Image } from "react-native";
import { Link } from "expo-router";
import { useFonts, Poppins_400Regular, Poppins_600SemiBold, Poppins_800ExtraBold } from "@expo-google-fonts/poppins";
import { useState, useEffect } from "react"; 
import SidePanel from "./components/SidePanel";
import OrderSummary from "./components/OrderSummary";

const ZORGO_PURPLE = "rgb(153,67,233)";

// dummy data 

/*
interface OrderSummaryProps {
    name:string,
    timeStamp:number,
    taxRate:number,
    items:{
        name:string,
        cost:string,
        specs:string[]
    }[]

}
    */

const orders = [
  {
    name:"Jerry",
    timeStamp:1678886400000,
    taxRate:0.06,
    items:[
      {name:"Burger",cost:5,specs:["NO CHEESE", "NO MUSTARD"]},
      {name:"Taco",cost:8.5,specs:[]}
    ]
  },


  {
    name:"Thomas",
    timeStamp:1678886300000,
    taxRate:0.06,
    items:[
      {name:"Fries",cost:3.15,specs:[]},
    ]
  }
]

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

            <FlatList data={orders} renderItem={({item,index}) => {
                return (
                  <OrderSummary key={index} name={item.name} timeStamp={item.timeStamp} taxRate={item.taxRate} items ={item.items}/>
                );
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
