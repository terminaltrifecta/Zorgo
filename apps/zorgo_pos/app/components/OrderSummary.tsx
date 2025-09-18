import { View, Text, StyleSheet, TouchableOpacity, FlatList, Image } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useState } from "react";
import { Order } from "../config/interfaces";





const ZORGO_PURPLE = "rgb(153,67,233)";

const OrderSummary = (props: Order) => {

    const dateObject = new Date(props.time_placed as unknown as number);
    const dateString = dateObject.toLocaleTimeString('en-US', { timeStyle: 'short' });

    let subTotal = 0;
    for (let i = 0; i < props.items.length; i++) subTotal += Number(props.items[i].price);

    const tax = subTotal * 0.06;
    const total = subTotal + tax;

    /* this is just some dummy data
    but it should be unique to each item in the order. 
    for the sake of just getting the ui done im giving every item the same specifications and comments*/

    const itemSpecs = [
        {title:"Tortilla", content:"Corn"},
        {title:"Toppings", content:"Pico De Gallo, Lettuce, Corn"},
        {title:"Comments", content: "Please give me sauce on the side"}
    ]




    return (
        <View style={styles.container}>
            
            <View style={styles.orderHeader}>
                
                {/* left side of header */}
                <View>
                    <Text style={styles.name}>{props.customer.first_name + " " + props.customer.last_name}</Text>
                    <Text style={styles.dueWarning}>Due in 5 minutes</Text>
                </View>

                {/* right side of header */}
                <View style={{alignItems:"center"}}>
                    <Image style={styles.orderTypeImage} source={require("../../assets/images/doordash-full.png")}></Image>
                    <Text style={styles.orderTypeLabel}>Delivery</Text>
                </View>
                
            </View>

            
            <View style={styles.content}>
                {props.items.map(item => (

    
                    <View style={{ marginBottom: 20, flexDirection:"row"}}>
                        
                        <Text style={styles.itemCount}>2</Text>

                        <View style={{flex:1}}>
                            <Text style={styles.itemName}>{item.name}</Text>
                            {/* The specifications under each order */}
                            <View style={{marginLeft:10, flex:1}}>
                                {itemSpecs.map(spec => (
                                    <Text style={styles.itemSpec}><Text style={{fontWeight:700}}>{spec.title + "  "}</Text>{spec.content}</Text>
                                ))}
                                
                            </View>

                        </View>
                            
                        
                    </View>

                        
        
                ))}


            </View>
            <Text style={styles.orderTotal}>{"$" + ((Number(total)) / 100).toFixed(2)}</Text>
            

        </View>
    )
}

const styles = StyleSheet.create({
    container: {
        backgroundColor: "rgb(255,255,255)",
        borderColor: "rgba(0,0,0,0.2)",
        borderWidth: 0,
        padding: 0,
        borderRadius: 30,
        margin: 20,

        overflow: "hidden",
        flex:1,
        elevation:10,
    },

    content: {
        padding: 20,
        flex:1,
    },

    orderHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        backgroundColor: ZORGO_PURPLE,
        padding: 20,
        borderRadius: 0,
    },

    orderTypeImage:{
        width:35,
        height:35,
    },

    orderTypeLabel:{
        color:"white",
        fontSize:16
    },

    name: {
        fontSize: 22,
        fontWeight: 600,
        color: "white",
    },
    dueWarning:{
        color:"white"
    },
    time: {
        fontWeight: 600,
        fontSize: 16,
        color: "rgb(50,50,50)"
    },

    itemCount:{
        fontSize:20,
        fontWeight:700,
        marginRight:10,
        color: "rgb(50,50,50)"
    },

    itemName: {
        fontSize: 20,
        fontWeight: 600,
        color: "rgb(50,50,50)",
        marginBottom:10
    },

    itemSpec:{
        fontSize:15,
        fontWeight:300,
        color:"rgb(50,50,50)"
    },

    orderTotal:{
        fontSize:30,
        textAlign:"right",
        margin:20,
        fontWeight:700,
        color:"rgb(50,50,50)",
    }





});

export default OrderSummary;