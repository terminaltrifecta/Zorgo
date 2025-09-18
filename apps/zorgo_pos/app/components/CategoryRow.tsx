import { View, Text, StyleSheet, TouchableOpacity, FlatList, Image } from "react-native"
import React from "react"
import { MenuItem, Category } from "../config/interfaces";

interface CategoryRowProps {
  category: Category;
  items: MenuItem[];
  search: string;
}

const CategoryRow = (props: CategoryRowProps) => {

  const normalizedSearch = props.search.toLowerCase().trim();
  let empty = true;
  for (let i of props.items) {
    const displayName = (i.item_name || i.name || "").toLowerCase();
    if (displayName.includes(normalizedSearch)) { empty = false; break; }
  }

  if (empty) return <></>

  return (
    <View style={{ marginBottom: 40 }}>

      <View style={styles.header}>
        <View style={styles.bar}></View>
        <Text style={styles.headerText}>{props.category.name}</Text>
      </View>

      <FlatList
        data={props.items}
        renderItem={({ item, index }) => {
          const displayName = item.item_name || item.name;
          const displayPrice = typeof item.price === "number" ? item.price : 0;
          return (


            displayName.toLowerCase().includes(normalizedSearch) ?
              <TouchableOpacity key={index}>
                <View style={styles.itemContainer}>
                  <Image style={styles.itemImage} source={require("../../assets/images/placeholder-item.png")} />
                  <Text style={styles.itemName}>{displayName}</Text>
                  <Text style={styles.itemPrice}>${(displayPrice / 100).toFixed(2)}</Text>
                </View>
              </TouchableOpacity> : <></>
          )

        }}
        horizontal={true}
        showsHorizontalScrollIndicator={false}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 20,
    marginBottom: 20,
  },
  bar: {
    backgroundColor: "rgb(153,67,233)",
    height: 30,
    width: 4,
    borderRadius: 20,
    marginTop: 4,
    marginRight: 10
  },
  headerText: {
    fontSize: 24,
    fontWeight: 700,
    color: "rgb(50,50,50)",
  },

<<<<<<< HEAD
    itemContainer:{
      borderColor:"rgba(0,0,0,0.1)",
      borderWidth:0,
      padding:0,
      borderRadius:20,
      marginRight:20,
      backgroundColor:"rgb(255,255,255)",
      overflow:"hidden",
      marginBottom:10,
      elevation:10,
  
    },
    itemImage:{
      width:160,
      height:160,
    },
    itemName:{
      padding:10,
      fontWeight:600,
      paddingBottom:0,
      color:"rgb(50,50,50)",
      width:160,
    },
    itemPrice:{
      padding:10,
      paddingTop:0,
      fontWeight:700,
      color:"rgb(153,67,233)"
    }
=======
  itemContainer: {
    borderColor: "rgba(0,0,0,0.1)",
    borderWidth: 0,
    padding: 5,
    borderRadius: 10,
    marginRight: 20,
    backgroundColor: "rgb(255,255,255)",
    overflow: "hidden",
    marginBottom: 10,

  },
  itemImage: {
    width: 160,
    height: 160,
    borderRadius: 8,
  },
  itemName: {
    padding: 10,
    fontWeight: 700,
    paddingBottom: 0,
    color: "rgb(50,50,50)",
    width: 160,
  },
  itemPrice: {
    padding: 10,
    paddingTop: 0,
    fontWeight: 700,
    color: "rgb(153,67,233)"
  }
>>>>>>> 7659afecebeee7dd8ab1c1dc449b46773f6b33b5
});

export default CategoryRow