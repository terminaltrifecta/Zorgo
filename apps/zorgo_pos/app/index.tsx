import { SafeAreaView, StyleSheet, Text, TouchableOpacity, FlatList, View, TextInput, Image } from "react-native";
import { Link } from "expo-router";
import { useFonts, Poppins_400Regular, Poppins_600SemiBold, Poppins_800ExtraBold } from "@expo-google-fonts/poppins";
import { useState, useEffect } from "react"; 
import SidePanel from "./components/SidePanel";
import CategoryRow from "./components/CategoryRow";
import CheckoutSummary from "./components/CheckoutSummary";

const ZORGO_PURPLE = "rgb(153,67,233)";

// dummy data
const menu = [
  {
    name:"Breakfast",
    items: [
      {name:"Breakfast Option 1",price: 7.00, imageUrl:"https://www.tacobell.com/images/22963_beef_grilled_cheese_burrito_640x650.jpg"},
      {name:"Breakfast Option 2",price: 7.00, imageUrl:"https://www.tacobell.com/images/22963_beef_grilled_cheese_burrito_640x650.jpg"},
      {name:"Breakfast Option 3",price: 7.00, imageUrl:"https://www.tacobell.com/images/22963_beef_grilled_cheese_burrito_640x650.jpg"},
      {name:"Breakfast Option 4",price: 7.00, imageUrl:"https://www.tacobell.com/images/22963_beef_grilled_cheese_burrito_640x650.jpg"}
    ]
  },

  {
    name:"Burritos",
    items: [
      {name:"BR1",price: 7.50, imageUrl:"https://www.tacobell.com/images/22963_beef_grilled_cheese_burrito_640x650.jpg"},
      {name:"BR2",price: 7.00, imageUrl:"https://www.tacobell.com/images/22963_beef_grilled_cheese_burrito_640x650.jpg"},
      {name:"BR3",price: 7.00, imageUrl:"https://www.tacobell.com/images/22963_beef_grilled_cheese_burrito_640x650.jpg"},
      {name:"BR4",price: 7.00, imageUrl:"https://www.tacobell.com/images/22963_beef_grilled_cheese_burrito_640x650.jpg"}
    ]
  },

  {
    name:"Quesadillas",
    items: [
      {name:"BR1",price: 7.00, imageUrl:"https://www.tacobell.com/images/22963_beef_grilled_cheese_burrito_640x650.jpg"},
      {name:"BR2",price: 7.00, imageUrl:"https://www.tacobell.com/images/22963_beef_grilled_cheese_burrito_640x650.jpg"},
      {name:"BR3",price: 7.00, imageUrl:"https://www.tacobell.com/images/22963_beef_grilled_cheese_burrito_640x650.jpg"},
      {name:"BR4",price: 7.00, imageUrl:"https://www.tacobell.com/images/22963_beef_grilled_cheese_burrito_640x650.jpg"}
    ]
  },
]

export default function Index() {


  // load fonts
  let [fontsLoaded] = useFonts({
    Poppins_400Regular,
    Poppins_600SemiBold,
    Poppins_800ExtraBold,
  });

  const [search, setSearch] = useState("");

  return (

    
    

    <SafeAreaView style={styles.body}>
        <SidePanel current="Menu"/>
        <View style={styles.right}>
          
          <View style={{padding:30, flex:1}}>

            <View style={styles.searchContainer}>
              <TextInput style={styles.searchInput} placeholder="Search menu items..." placeholderTextColor={"rgba(0,0,0,0.4)"} value={search} onChangeText={setSearch}></TextInput>
            </View>


            <FlatList 
              data={menu}
              renderItem={({item,index}) => {
                return(
                  <CategoryRow key={index} category={item} search={search}/>
                )
              }}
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
    flexDirection:"row"
  },
  right:{
    flex:3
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
    fontWeight:400
  },
})
