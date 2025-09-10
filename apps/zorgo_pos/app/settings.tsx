import { SafeAreaView, StyleSheet, Text, TouchableOpacity, FlatList, View, TextInput, Image } from "react-native";
import { Link } from "expo-router";
import { useFonts, Poppins_400Regular, Poppins_600SemiBold, Poppins_800ExtraBold } from "@expo-google-fonts/poppins";
import { useState, useEffect } from "react"; 
import Navbar from "./components/Navbar";
import UserBlock from "./components/UserBlock";
import PrinterSummary from "./components/PrinterSummary";

const ZORGO_PURPLE = "rgb(153,67,233)";

// dummy data
const users = ["Michael Jordan","Barry Allen", "John Smith"];
const printers = [
  {name:"Printer 1", connected:true},
  {name:"Printer 2", connected:true},
  {name:"Printer 3", connected:false}
]

export default function Index() {

  const [current, setCurrent] = useState(0);

  const notSignedIn = [];
  for(let i = 0; i < users.length; i++){
    if(i == current) continue;
    notSignedIn.push(users[i]);
  }

  return (

    
    

    <SafeAreaView style={styles.body}>
        <Navbar onOrders={false}/>

        <View style={styles.main}>
          <View style={{padding:30}}>

            {/* Accounts/Users section */}
            <View style={styles.header}>
              <View style={styles.bar}></View>
               <Text style={styles.headerText}>Accounts</Text>
            </View>

            

            <UserBlock name={users[current]} signedIn={true}/>
            <FlatList 
              data={notSignedIn}
              renderItem={({item,index}) => {return (
                <UserBlock key={index} name={item} signedIn={false}/>
              )}}
            />

            <View style={{height:40}}></View>


            <View style={styles.header}>
              <View style={styles.bar}></View>
              <Text style={styles.headerText}>Devices</Text>
            </View>

            <FlatList 
              data={printers} 
              renderItem={({item,index}) => { return (
                <PrinterSummary key={index} name={item.name} connected={item.connected}/>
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
    backgroundColor:"rgb(237,237,237)"
  },
  main:{
    flex:1,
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
