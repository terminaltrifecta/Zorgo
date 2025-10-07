import { View, Text, StyleSheet, TouchableOpacity, Image } from "react-native";



interface UserBlockProps {
    name: string,
    signedIn: boolean
    onPress: () => void
}

const ZORGO_PURPLE = "rgb(153,67,233)";

const UserBlock = (props: UserBlockProps) => {
    return (
        <TouchableOpacity style={props.signedIn ? [styles.container, styles.transp] : styles.container} onPress={props.onPress}>

            <Image style={styles.userIcon} source={require("../../assets/images/account-icon.png")} />
            <View>
                <Text style={styles.name}>{props.name}</Text>
                {props.signedIn ? <Text>Currently Signed in</Text> : <></>}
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

    transp: {
        opacity: .6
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





});

export default UserBlock;