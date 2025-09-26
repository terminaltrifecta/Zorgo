import { View, Text, StyleSheet, TouchableOpacity, FlatList, Image } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useState } from "react";
import { Order } from "../config/interfaces";
import usePrintStore from "../store/slices/printer";





const ZORGO_PURPLE = "rgb(153,67,233)";

const OrderSummary = (props: Order) => {
    const printReceipt = usePrintStore((state) => state.printReceipt);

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
                <View style={styles.headerLeft}>
                    <Text style={styles.name}>{props.customer.first_name + " " + props.customer.last_name}</Text>
                    <Text style={styles.dueWarning}>Due in 5 minutes</Text>
                </View>

                {/* right side of header */}
                <View style={{alignItems:"center", display:"flex", flexDirection:"row", gap:10}}>
                    
                    {/* doordash delivery. this should only be shown on doordash orders when implemented */}
                    {/* <Image style={styles.orderTypeImage} source={require("../../assets/images/doordash-full.png")} />
                    <Text style={styles.orderTypeLabel}>Delivery</Text> */}

                    {/* print button */}
                    <TouchableOpacity style={styles.printButton} onPress={printReceipt}>
                        <svg width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" fill-rule="evenodd" d="m4.2 8.364l2.05-.228V3.913c0-.643.49-1.18 1.13-1.24a50.3 50.3 0 0 1 9.24 0c.64.06 1.13.597 1.13 1.24v4.223l2.05.228a1.59 1.59 0 0 1 1.369 1.198a14.15 14.15 0 0 1 0 6.82l-.153.615a.66.66 0 0 1-.643.503H17.75v2.583a1.21 1.21 0 0 1-1.09 1.205c-3.099.31-6.221.31-9.32 0a1.21 1.21 0 0 1-1.09-1.205V17.5H3.627a.66.66 0 0 1-.643-.503l-.153-.615a14.15 14.15 0 0 1 0-6.82a1.59 1.59 0 0 1 1.37-1.198m3.55-.374a52 52 0 0 1 8.5 0V4.146a49 49 0 0 0-8.5 0zm0 8.19v3.64a45 45 0 0 0 8.5 0v-3.64a45.3 45.3 0 0 0-8.5 0m10-5.18a1.25 1.25 0 1 0 0 2.5a1.25 1.25 0 0 0 0-2.5" clip-rule="evenodd"/></svg>
                    </TouchableOpacity>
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

    printButton: {
        backgroundColor: "rgba(255,255,255,0.2)",
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 10,
        marginRight: 15,
        color: "white",
    },

    headerLeft: {
        flex: 1,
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