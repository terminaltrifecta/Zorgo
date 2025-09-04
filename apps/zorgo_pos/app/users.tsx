import { SafeAreaView, StyleSheet, Text, TouchableOpacity, FlatList, View, TextInput, Image } from "react-native";
import { Link } from "expo-router";
import { useFonts, Poppins_400Regular, Poppins_600SemiBold, Poppins_800ExtraBold } from "@expo-google-fonts/poppins";
import { useState, useEffect } from "react"; 
import SidePanel from "./components/SidePanel";
import UserBlock from "./components/UserBlock";

const ZORGO_PURPLE = "rgb(153,67,233)";

// dummy data
const users = ["Michael Jordan","Barry Allen", "John Smith"];

export default function Index() {

  const [current, setCurrent] = useState(0);

  const notSignedIn = [];
  for(let i = 0; i < users.length; i++){
    if(i == current) continue;
    notSignedIn.push(users[i]);
  }

  return (

    
    

    <SafeAreaView style={styles.body}>
        <SidePanel current="Users"/>
        <View style={styles.right}>
          <View style={{padding:30}}>

            <View style={styles.header}>
              <View style={styles.bar}></View>
               <Text style={styles.headerText}>Switch User</Text>
            </View>

            

              <UserBlock name={users[current]} signedIn={true}/>
              <FlatList style={{flex:1}}
                data={notSignedIn}
                renderItem={({item,index}) => {return (
                  <UserBlock key={index} name={item} signedIn={false}/>
                )}}
              />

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
