import { SafeAreaView, StyleSheet, Text, TouchableOpacity, FlatList, View, TextInput, Image } from "react-native";
import { Link, Href } from "expo-router";
import { useFonts, Poppins_400Regular, Poppins_600SemiBold, Poppins_800ExtraBold } from "@expo-google-fonts/poppins";
import { useState, useEffect } from "react"; 
import SidePanel from "./components/SidePanel";
import CategoryRow from "./components/CategoryRow";
import CheckoutSummary from "./components/CheckoutSummary";
import Navbar from "./components/Navbar";

const ZORGO_PURPLE = "rgb(153,67,233)";

// dummy data
const menu = [
  {
    name:"Breakfast",
    items: [
      {name:"Breakfast Option 1",price: 7.00, imageUrl:"none"},
      {name:"Image test :)",price: 7.00, imageUrl:"https://s7d1.scene7.com/is/image/mcdonalds/DC_202302_0005-999_BigMac_1564x1564-1:product-header-mobile?wid=1313&hei=1313&dpr=off"},
      {name:"Breakfast Option 3",price: 7.00, imageUrl:"none"},
      {name:"Breakfast Option 4",price: 7.00, imageUrl:"none"}
    ]
  },

  {
    name:"Burritos",
    items: [
      {name:"Another image test !!!!",price: 7.50, imageUrl:"https://www.tacobell.com/images/23394_new_chicken_enchilada_burrito_269x269.jpg"},
      {name:"BR2",price: 7.00, imageUrl:"none"},
      {name:"BR3",price: 7.00, imageUrl:"none"},
      {name:"BR4",price: 7.00, imageUrl:"none"}
    ]
  },

  {
    name:"Quesadillas",
    items: [
      {name:"BR1",price: 7.00, imageUrl:"none"},
      {name:"BR2",price: 7.00, imageUrl:"none"},
      {name:"BR3",price: 7.00, imageUrl:"none"},
      {name:"BR4",price: 7.00, imageUrl:"none"}
    ]
  },
]

export default function Index() {


  const [search, setSearch] = useState("");

  return (

    
    

    <SafeAreaView style={styles.body}>
        
        {/* Using a custom navbar instead of the navbar component because of the search bar */}
        <View style={styles.navbarContainer}>
      
  
          {/* Right side of nav bar*/}
          <View style={{flexDirection:"row", alignItems:"center"}}>
              
            <Link href={"/" as Href} dismissTo>
              <View style={styles.navButton}>
                <Image style={styles.navImage} source={require("../assets/images/back-icon.png")}/>
              </View>
            </Link>
            
          </View>

          {/* Search bar in navbar */}
          <TextInput style={styles.searchInput} placeholder="Search menu items..." placeholderTextColor={"rgba(0,0,0,0.4)"} value={search} onChangeText={setSearch}></TextInput>
  
          {/* Left side of nav bar*/}
          <View style={{flexDirection:"row", alignItems:"center"}}>
              
            <Link href={"/settings"}>
              <View style={styles.navButton}>
                <Image style={styles.navImage} source={require("../assets/images/settings-icon.png")}/>
              </View>
            </Link>        
  
          </View>
      </View>


        <View style={styles.main}>
          
          <View style={{padding:30,paddingTop:0, paddingBottom:10, flex:1}}>

            <FlatList 

              data={menu}
              renderItem={({item,index}) => {
                return(
                  <CategoryRow key={index} category={item} search={search}/>
                )
              }}

              showsVerticalScrollIndicator={false}
            />
          </View>

          <CheckoutSummary count={3} taxRate={0.06} subTotal={24.5} />

          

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
    flex:1
  },

  navbarContainer:{
    backgroundColor:"rgb(237,237,237)",
    padding:10,
    paddingLeft:30,
    paddingRight:30,
    borderBottomColor:"rgba(0,0,0,0.1)",
    borderBottomWidth:0,
    flexDirection:"row",
    alignItems:"center",
    justifyContent:"space-between"
  },

  navButton:{
    padding:15,
    backgroundColor:"rgba(0,0,0,.05)",
    borderRadius:22,
  },

  navImage:{
    width:25,
    height:25,
  },

  searchContainer:{
    flexDirection:"row",
    alignItems:"center",
    borderWidth:2,
    borderRadius:12,
    padding:5,
    paddingLeft:10,
    borderColor:"rgba(0,0,0,0.1)",
    marginBottom:20,
  },

  searchInput:{
    flex:1,
    fontWeight:600,
    padding:13,
    paddingLeft:20,
    paddingRight:20,
    marginLeft:10,
    marginRight:10,
    backgroundColor:"rgba(0,0,0,.05)",
    color:"rgb(50,50,50)",
    fontSize:20,
    borderRadius:15,
  },
})
