import { View, Text, StyleSheet, TouchableOpacity, Image } from "react-native";
import { ZORGO_PURPLE } from "@zorgo/shared";
interface LocationSelectProps {
    name: string,
    selected: boolean
    onPress: () => void
}

const LocationSelect = (props: LocationSelectProps) => {
    return (
        <TouchableOpacity style={props.selected ? [styles.container, styles.cardSelected] : styles.container} onPress={props.onPress}>

            <View>
                <Text style={props.selected ? [styles.name, styles.nameSelected] : styles.name}>{props.name}</Text>
                {props.selected ? <Text style={styles.nameSelected}>Currently Selected</Text> : <></>}
            </View>

        </TouchableOpacity>
    )
}

const styles = StyleSheet.create({
    container: {
        backgroundColor: "rgb(255,255,255)",
        width: "100%",
        padding: 10,
        flexDirection: "row",
        alignItems: "center",
        borderRadius: 20,
        marginBottom: 10,
    },

    cardSelected: {
        backgroundColor: "rgba(133, 24, 242, 0.45)"
    },

    content: {
        padding: 5,
        borderRadius: 100,
        flexDirection: "row",
        alignItems: "center",
    },

    userIcon: {
        width: 40,
        height: 40,
        backgroundColor: 'rgba(153,67,233,0.25)',
        borderRadius: 100,
        marginRight: 10,
    },

    name: {
        fontSize: 20,
        fontWeight: 600,
        color: "rgb(50,50,50)"
    },
    nameSelected: {
        color: "rgb(255,255,255)"
    },

});

export default LocationSelect;