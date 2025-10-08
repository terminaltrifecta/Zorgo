import { View, Text, StyleSheet, TouchableOpacity, FlatList, Image } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useState } from "react";
import { Order } from "../config/interfaces";
import useMenuStore from "../store/slices/menu";
import usePrintStore from "../store/slices/printer";
import ViewShot from "react-native-view-shot";
import { setOrderInQuestion } from "../store/slices/printer";




const ZORGO_PURPLE = "rgb(153,67,233)";

const OrderSummary = (props: Order) => {

    let subTotal = 0;
    for (let i = 0; i < props.items.length; i++) subTotal += Number(props.items[i].price);

    const tax = subTotal * 0.06;
    const total = subTotal + tax;

    return (

        <View style={styles.container}>


            <View style={styles.orderHeader}>


                {/* left side of header */}
                <View style={styles.headerLeft}>
                    <Text style={styles.name}>{props.customer.first_name + " " + props.customer.last_name}</Text>
                    <Text style={styles.dueWarning}>Due at {
                        new Date(props.time_placed!).toLocaleDateString('en-US', {
                            timeZone: 'America/New_York',
                            hour: "2-digit",
                            minute: "2-digit",
                        })
                    }</Text>
                    <Text style={styles.dueWarning}>{props.customer.phone.replace(/(\d{3})(\d{3})(\d{4})/, "($1) $2-$3")}</Text>
                    <Text style={styles.dueWarning}>Order Number #{props.order_id}</Text>
                </View>

                {/* right side of header */}
                <View style={{ alignItems: "center", display: "flex", flexDirection: "row", gap: 10 }}>

                    {/* doordash delivery. this should only be shown on doordash orders when implemented */}
                    {/* <Image style={styles.orderTypeImage} source={require("../../assets/images/doordash-full.png")} />
                    <Text style={styles.orderTypeLabel}>Delivery</Text> */}


                    <TouchableOpacity style={styles.printButton} onPress={() => (
                        setOrderInQuestion(props), usePrintStore.getState().printReceipt()
                    )}>
                    </TouchableOpacity>

                </View>


            </View>


            <View style={styles.content}>
                {props.items.map((item, index) => (


                    <View style={{ marginBottom: 20, flexDirection: "row" }} key={index}>

                        <Text style={styles.itemCount}>{item.quantity}</Text>

                        <View style={{ flex: 1 }}>
                            <Text style={styles.itemName}>{item.name}</Text>
                            <View style={{ marginLeft: 10, flex: 1 }}>
                                <Text style={styles.itemSpec}>{item.notes}</Text>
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
        flex: 1,
        elevation: 10,
    },

    content: {
        padding: 20,
        flex: 1,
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

    orderTypeImage: {
        width: 35,
        height: 35,
    },

    orderTypeLabel: {
        color: "white",
        fontSize: 16
    },

    name: {
        fontSize: 22,
        fontWeight: 600,
        color: "white",
    },
    dueWarning: {
        color: "white"
    },
    time: {
        fontWeight: 600,
        fontSize: 16,
        color: "rgb(50,50,50)"
    },

    itemCount: {
        fontSize: 20,
        fontWeight: 700,
        marginRight: 10,
        color: "rgb(50,50,50)"
    },

    itemName: {
        fontSize: 20,
        fontWeight: 600,
        color: "rgb(50,50,50)",
        marginBottom: 10
    },

    itemSpec: {
        fontSize: 15,
        fontWeight: 300,
        color: "rgb(50,50,50)"
    },

    orderTotal: {
        fontSize: 30,
        textAlign: "right",
        margin: 20,
        fontWeight: 700,
        color: "rgb(50,50,50)",
    }





});

export default OrderSummary;