import { SafeAreaView, StyleSheet, Text, TouchableOpacity, FlatList, View, TextInput } from "react-native";
import SideOptions from "./components/SideOptions";
import CategoryRow from "./components/CategoryRow";
import { Search } from 'iconoir-react-native';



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
  return (

    

    <SafeAreaView style={{flex:1, backgroundColor:"rgb(247,247,247)"}}>

      <View style={{flexDirection:"column", flex:1}}>

        {/*Search bar area*/}
        <View style={styles.upperContainer}>
          <Text style={styles.logoText}>Zorgo</Text>
          <View style={styles.searchContainer}>
            <Search color="rgb(153,67,233)" width={14} strokeWidth={3} style={{marginRight:10}}/>
            <TextInput style={styles.searchInput} placeholder="Search menu items..." placeholderTextColor={"rgba(0,0,0,0.4)"}></TextInput>
          </View>
        </View>

        {/*Menu items*/}
        <View style={styles.lowerContainer}>

          <View style={styles.leftSide}>
            <SideOptions currentlyOn="Breakfast" menu={menu}/>
          </View>


          <View style={styles.rightSide}>
            <FlatList 
              data={menu}
              renderItem={({item}) => {
                return(
                  <CategoryRow category={item}/>
                )
              }}
            />
            {/*Checkout summary*/}
          </View>
    
        </View>
    
      </View>


    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  logoText:{
    fontWeight:800,
    fontSize:35,
    color:"rgb(153,67,233)",
    flex:1,
    textAlign:"center"
  },

  searchContainer:{
    flex:4,
    flexDirection:"row",
    alignItems:"center",
    borderWidth:2,
    borderRadius:12,
    padding:5,
    paddingLeft:10,
    borderColor:"rgba(0,0,0,0.1)",
    height:"auto"
  },

  searchInput:{
    flex:1,
    fontWeight:400
  },

  upperContainer:{
    flexDirection:"row",
    justifyContent:"space-between",
    alignItems:"center",
    padding:20,
  },
  lowerContainer:{
    flex:1,
    flexDirection:"row",
  },

  leftSide:{
    flex:1,
    padding:5,
    flexDirection:"column"
  },
  rightSide:{
    flex:4,
    padding:30,
    borderLeftColor:"rgba(153,67,233,0.15)",
    borderLeftWidth:1
  }
})
