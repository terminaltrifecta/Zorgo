import { View, Text, StyleSheet, TouchableOpacity, FlatList, Image } from "react-native"

interface CategoryRowProps {
  category: {
    name: string;
    items: {
      name: string;
      price: number;
      imageUrl: string;
    }[];
  };

  search:string
}

const CategoryRow = (props:CategoryRowProps) => {

  let empty = true;
  for(let i of props.category.items){
    if(i.name.toLowerCase().includes(props.search.toLowerCase())) empty = false;
  }

  if(empty) return <></>

  return (
    <View style={{marginBottom:40}}>

      <View style={styles.header}>
        <View style={styles.bar}></View>
        <Text style={styles.headerText}>{props.category.name}</Text>
      </View>

      <FlatList
        style={{overflow:"visible",paddingLeft:20}}
        data={props.category.items}
        renderItem={({item, index}) => {return (

            
            item.name.toLowerCase().includes(props.search.toLowerCase()) ?
            <TouchableOpacity key={index}>
              <View style={styles.itemContainer}>
                <Image style={styles.itemImage} source={item.imageUrl=="none" ? require("../../assets/images/placeholder-item.png"): {uri: item.imageUrl}}/>
                <Text style={styles.itemName}>{item.name}</Text>
                <Text style={styles.itemPrice}>${item.price.toFixed(2)}</Text>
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
    header:{
      flexDirection:"row",
      alignItems:"center",
      marginTop:20,
      marginBottom:20,
    },
    bar:{
      backgroundColor:"rgb(153,67,233)",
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
});

export default CategoryRow