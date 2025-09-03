import { View, Text, StyleSheet, TouchableOpacity, FlatList, Image} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useState } from "react";



interface OrderSummaryProps {
    name:string,
    timeStamp:number,
    taxRate:number,
    items:{
        name:string,
        cost:number,
        specs:string[]
    }[]

}

const ZORGO_PURPLE = "rgb(153,67,233)";

const OrderSummary = (props:OrderSummaryProps) => {

    const dateObject = new Date(props.timeStamp);
    const dateString = dateObject.toLocaleTimeString('en-US', { timeStyle: 'short' });

    let subTotal = 0;
    for(let i = 0; i < props.items.length; i++) subTotal += props.items[i].cost;

    const tax = subTotal * props.taxRate;
    const total = subTotal + tax;

    const [hidden, setHidden] = useState(false);

    return (
    <View style={styles.container}>
        <TouchableOpacity style={styles.toggleView} onPress={() => {setHidden(!hidden)}}>
            <Text style={styles.name}>{props.name}</Text>
            <Text style={styles.time}>{dateString}</Text>
        </TouchableOpacity>

        { hidden == false ?
        <View style={styles.content}>
            <FlatList
                
                data={props.items}
                renderItem={({item,index}) => {
                    return (
                        <View style={{marginBottom:20}}>
                            <View style={{flexDirection:"row",justifyContent:"space-between"}}>
                                <Text style={styles.itemName}>{item.name}</Text>
                                <Text style={styles.itemName}>{"$" + item.cost.toFixed(2)}</Text>
                            </View>
                            {item.specs.map(spec => (
                            <Text style={{opacity:.6}}>{spec}</Text>
                            ))}
                        </View>
                        
                    )
                }}
            />

            <View style={styles.horBar}></View>

            <View style={{flexDirection:"row",justifyContent:"space-between"}}>
                <Text style={styles.itemName}>Total (+tax)</Text>
                <Text style={styles.itemName}>{"$" + total.toFixed(2)}</Text>
            </View>

        </View>
        :<></>}
        
    </View>
  )
}

const styles = StyleSheet.create({
    container:{
        backgroundColor:"rgb(255,255,255)",
        width:"100%",
        borderColor:"rgba(0,0,0,0.2)",
        borderWidth:2,
        padding:0,
        borderRadius:15,
        marginBottom:20,
        marginTop:20,
        overflow:"hidden"
    },

    content:{
        
        padding:20,
        borderRadius:8,
    },

    toggleView:{
        flexDirection:"row",
        justifyContent:"space-between",
        alignItems:"center",
        backgroundColor:"rgb(245,236,252)",
        padding:20,
        borderRadius:0,
    },

    name:{
        fontSize:25,
        fontWeight:600,
        color:"rgb(50,50,50)",
    },
    time:{
        fontWeight:600,
        fontSize:16,
        color:"rgb(75,75,75)"
    },

    itemName:{
        fontSize:20,
        fontWeight:600,
        color:"rgb(75,75,75)"
    },

    horBar:{
        width:"100%",
        marginBottom:20,
        marginTop:0,
        height:2,
        backgroundColor:"rgba(0,0,0,0.1)"
    }

   


    
});

export default OrderSummary;