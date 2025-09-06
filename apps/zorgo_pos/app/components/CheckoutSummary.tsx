import { View, Text, StyleSheet, TouchableOpacity } from "react-native";

interface CheckoutSummaryProps {
    count: number;
    taxRate: number;
    subTotal: number;
}

const ZORGO_PURPLE = "rgb(153,67,233)";

const CheckoutSummary = (props: CheckoutSummaryProps) => {

    const tax = props.subTotal * props.taxRate;
    const total = props.subTotal + tax;



    return (
        <View style={styles.container}>
                <View style={styles.left}>

                    <View style={[styles.leftRow, {opacity:.75}]}>
                        <Text style={styles.leftText}>Subtotal</Text>
                        <Text style={styles.leftText}>${props.subTotal.toFixed(2)}</Text>
                    </View>

                    <View style={[styles.leftRow, {opacity:.75}]}>
                        <Text style={styles.leftText}>Tax</Text>
                        <Text style={styles.leftText}>${tax.toFixed(2)}</Text>
                    </View>
                    
                    <View style={styles.leftRow}>
                        <Text style={[styles.leftText, {fontSize:20}]}>Total</Text>
                        <Text style={[styles.leftText, {fontSize:20}]}>${total.toFixed(2)}</Text>
                    </View>

                </View>
                <View style={styles.right}>
                    <Text style={{marginBottom:10,fontWeight:600, color:"rgb(75,75,75)", fontSize:18}}>{props.count} item(s)</Text>
                    <TouchableOpacity style={styles.cartButton} >
                        <Text style={styles.cartText}>View Cart</Text>
                    </TouchableOpacity>
                </View>
            </View>
    )
}

const styles = StyleSheet.create({
    container:{
        padding:30,
        backgroundColor:"rgba(0,0,0,.05)",
        borderWidth:0,
        borderColor:"rgba(0,0,0,0.1)",
        borderRadius:10,
        marginLeft:30,
        marginRight:30,
        alignItems:"center",
        marginBottom:10,
        flexDirection:"row",
    },

    horBar:{
        width:"50%",
        marginBottom:20,
        marginTop:0,
        height:4,
        borderRadius:100,
        backgroundColor:"rgba(0,0,0,0.2)"
    },

    left:{
        flex:1,
    },

    leftRow:{
        flexDirection:"row",
        justifyContent:"space-between",
        marginBottom:5
    },

    leftText:{
        fontSize:18,
        fontWeight:600,
        color:"rgb(50,50,50)"
    },

    right:{
        paddingLeft:20,
        justifyContent:"center",
        alignItems:"center",
        borderLeftWidth:3,
        borderLeftColor:"rgba(0,0,0,0.1)",
        marginLeft:20,
    },

    cartButton:{
        backgroundColor:ZORGO_PURPLE,
        padding:10,
        paddingLeft:15,
        paddingRight:15,
        borderRadius:10,
        
    },
    cartText:{
        fontSize:18,
        color:"rgb(255,255,255)",
        fontWeight:700,
    }

    
});

export default CheckoutSummary;