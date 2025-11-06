import { View, Text, StyleSheet, TouchableOpacity, Image } from "react-native";



interface PrinterSummaryProps {
    name: string,
    connected: boolean
}

const ZORGO_PURPLE = "rgb(153,67,233)";

const PrinterSummary = (props: PrinterSummaryProps) => {
    return (
        <View style={styles.container}>
            <View style={props.connected ? styles.greenDot : styles.redDot}></View>

            <View style={{ marginLeft: 15 }}>
                <Text style={styles.name}>{props.name}</Text>
                <Text style={styles.detail}>Connected: {props.connected ? "True" : "False"}</Text>
            </View>


        </View>
    )
}

const styles = StyleSheet.create({
    container: {
        backgroundColor: "rgb(255,255,255)",
        width: "100%",
        padding: 10,
        paddingLeft: 20,
        borderRadius: 20,
        marginBottom: 10,
        flexDirection: "row",
        alignItems: "center",
    },


    greenDot: {
        width: 10,
        height: 10,
        backgroundColor: "rgb(105, 255, 105)",
        borderRadius: 100,
    },

    redDot: {
        width: 10,
        height: 10,
        backgroundColor: "rgb(255,105, 105)",
        borderRadius: 100,
    },

    name: {
        fontSize: 20,
        fontWeight: 600,

    },

    detail: {
        color: "rgb(100,100,100)",
    }



});

export default PrinterSummary;