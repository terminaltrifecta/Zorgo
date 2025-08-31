import { View, Text, StyleSheet, TouchableOpacity, Image} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Link } from "expo-router";
import { Href } from "expo-router";


interface SidePanelProps {
    current:string
}

const ZORGO_PURPLE = "rgb(153,67,233)";
const pages = [["Menu","/"], ["Orders","/orders"], ["Devices","/devices"]];

const SidePanel = (props:SidePanelProps) => {
  return (
    <View style={styles.container}>

        <LinearGradient colors={['rgba(153,67,233,0.25)', 'rgba(247,247,247,1)']} style={{flex: 1, padding:15}}>

            {pages.map((page, index) => (

                index == 0 ?
                <Link href={page[1] as Href} dismissTo key={index} 
                style={props.current === page[0] ? styles.linkSelected : styles.link}
                >{page[0]}</Link>
                :
                <Link href={page[1] as Href} key={index} 
                style={props.current === page[0] ? styles.linkSelected : styles.link}
                >{page[0]}</Link>
            ))}
        </LinearGradient>

        <View style={{padding:15, borderTopWidth:1, borderTopColor:"rgba(0,0,0,0.1)"}}>

            <View style={{flexDirection:"row", alignItems:"center"}}>
                <Image style={styles.userIcon} source={require("../../assets/images/account-icon.png")}/>
                <View>
                    <Text style={{fontWeight:600, color:"rgb(100,100,100)"}}>Welcome</Text>
                    <Text numberOfLines={1} style={{fontWeight:800, width:75, color:"rgb(50,50,50)"}}>Gio Mandwee</Text>
                </View>
                
            </View>

            <Link style={styles.usersLink} href={"/users" as Href}>Sign out</Link>
        </View>
    </View>
  )
}

const styles = StyleSheet.create({
    container:{
        flex:1,
        backgroundColor:"rgb(247,247,247)"
    },


    link:{
        fontWeight:600,
        fontSize:18,
        color:"rgb(50,50,50)",
        padding:10,
        borderRadius:10,
        marginBottom:10
    },

    linkSelected:{
        fontWeight:700,
        fontSize:18,
        backgroundColor:ZORGO_PURPLE,
        color:"rgb(255,255,255)",
        padding:10,
        borderRadius:10,
        marginBottom:10
    },

    userIcon:{
        width:40,
        height:40,
        backgroundColor:'rgba(153,67,233,0.25)',
        borderRadius:100,
        marginRight:10,
        
    },

    usersLink:{
        fontWeight:700,
        fontSize:15,
        backgroundColor:"rgba(255,50,50,0.25)",
        color:"rgba(216, 111, 111, 1)",
        padding:10,
        borderRadius:10,
        marginTop:20,
        textAlign:"center"
    }

});

export default SidePanel;