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

                <View style={styles.leftRow}>
                    <Text style={{fontWeight:800}}>Subtotal</Text>
                    <Text style={{fontWeight:800}}>${props.subTotal.toFixed(2)}</Text>
                </View>

                <View style={styles.leftRow}>
                    <Text style={{color:"rgb(100,100,100)"}}>Tax</Text>
                    <Text style={{color:"rgb(100,100,100)"}}>${tax.toFixed(2)}</Text>
                </View>
                
                <View style={styles.leftRow}>
                    <Text style={{color:ZORGO_PURPLE, fontWeight:800}}>Total</Text>
                    <Text style={{color:ZORGO_PURPLE, fontWeight:800}}>${total.toFixed(2)}</Text>
                </View>

            </View>
            <View style={styles.right}>
                <Text style={{marginBottom:10,fontWeight:600, color:"rgb(75,75,75)"}}>{props.count} item(s)</Text>
                <TouchableOpacity style={styles.cartButton} >
                    <Text style={styles.cartText}>View Cart</Text>
                </TouchableOpacity>
            </View>
        </View>
    )
}

const styles = StyleSheet.create({
    container:{
        flexDirection:"row",
        padding:15,
        borderTopWidth:1,
        borderTopColor:"rgba(0,0,0,0.0)"
    },

    left:{
        flex:1,
    },

    leftRow:{
        flexDirection:"row",
        justifyContent:"space-between",
        marginBottom:10
    },

    right:{
        paddingLeft:20,
        justifyContent:"center",
        alignItems:"center",
    },

    cartButton:{
        backgroundColor:ZORGO_PURPLE,
        padding:10,
        paddingLeft:15,
        paddingRight:15,
        borderRadius:10,
        
    },
    cartText:{
        fontSize:15,
        color:"rgb(255,255,255)",
        fontWeight:700,
    }

    
});

export default CheckoutSummary;