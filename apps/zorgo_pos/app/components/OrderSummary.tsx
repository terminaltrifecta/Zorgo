import { View, Text, StyleSheet, TouchableOpacity, FlatList, Image} from "react-native";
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
    const dateString = dateObject.toLocaleString();

    let subTotal = 0;
    for(let i = 0; i < props.items.length; i++) subTotal += props.items[i].cost;

    const tax = subTotal * props.taxRate;
    const total = subTotal + tax;

    const [hidden, setHidden] = useState(true);

    return (
    <View style={styles.container}>
        <TouchableOpacity style={styles.toggleView} onPress={() => {setHidden(!hidden)}}>
            <Text style={styles.name}>{props.name}</Text>
            <Text>{dateString}</Text>
        </TouchableOpacity>

        { hidden == false ?
        <View style={styles.content}>
            <FlatList
                
                data={props.items}
                renderItem={({item,index}) => {
                    return (
                        <View>
                            <View style={{flexDirection:"row",justifyContent:"space-between"}}>
                                <Text>{item.name}</Text>
                                <Text>{"$" + item.cost.toFixed(2)}</Text>
                            </View>
                            {item.specs.map(spec => (
                            <Text style={{marginLeft:10,opacity:.6}}>{spec}</Text>
                            ))}
                        </View>
                        
                    )
                }}
            />

            <View style={styles.horBar}></View>

            <View style={{flexDirection:"row",justifyContent:"space-between"}}>
                <Text>Subtotal</Text>
                <Text>{"$" + subTotal.toFixed(2)}</Text>
            </View>

            <View style={{flexDirection:"row",justifyContent:"space-between"}}>
                <Text>Tax</Text>
                <Text>{"$" + tax.toFixed(2)}</Text>
            </View>

            <View style={{flexDirection:"row",justifyContent:"space-between"}}>
                <Text>Total</Text>
                <Text>{"$" + subTotal.toFixed(2)}</Text>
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
        borderColor:"rgba(0,0,0,0.1)",
        borderWidth:2,
        padding:5,
        borderRadius:10,
        marginBottom:10,
    },

    content:{
        backgroundColor:"rgb(247,247,247)",
        padding:5,
        borderRadius:8,
        paddingLeft:10,
    },

    toggleView:{
        padding:10,
    },

     name:{
        fontSize:20,
        fontWeight:600,
        color:"rgb(50,50,50)"
    },

    horBar:{
        width:"100%",
        marginTop:20,
        marginBottom:20,
        height:2,
        backgroundColor:"rgba(0,0,0,0.1)"
    }

   


    
});

export default OrderSummary;