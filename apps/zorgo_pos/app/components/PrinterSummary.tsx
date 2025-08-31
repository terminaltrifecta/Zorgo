import { View, Text, StyleSheet, TouchableOpacity, Image} from "react-native";



interface PrinterSummaryProps {
    name:string,
    connected:boolean
}

const ZORGO_PURPLE = "rgb(153,67,233)";

const PrinterSummary = (props:PrinterSummaryProps) => {
  return (
    <View style={styles.container}>
        <View style={styles.content}>
            <View style={{flexDirection:"row", alignItems:"center"}}>
                <View style={props.connected ? styles.greenDot : styles.redDot}></View>
                <Text style={styles.name}>{props.name}</Text>
            </View>

            <View>
                <Text style={styles.detail}>Connected: {props.connected ? "True" : "False"}</Text>
            </View>
        </View>
        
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

    greenDot:{
        width:10,
        height:10,
        backgroundColor:"rgb(105, 255, 105)",
        borderRadius:100,
    },

    redDot:{
        width:10,
        height:10,
        backgroundColor:"rgb(255,105, 105)",
        borderRadius:100,
    },

    name:{
        fontSize:20,
        marginLeft:10,
        fontWeight:600,
        
    },

    detail:{
        color:"rgb(100,100,100)",
        marginTop:10,
    }


    
});

export default PrinterSummary;