import { View, Text, StyleSheet, TouchableOpacity, FlatList, Image} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useState } from "react";
import { Link, Href } from "expo-router";



interface NavbarProps {
    onOrders:boolean

}

const ZORGO_PURPLE = "rgb(153,67,233)";

const Navbar = (props:NavbarProps) => {

    return (
    <View style={styles.container}>
    

        {/* Right side of nav bar*/}
        <View style={{flexDirection:"row", alignItems:"center"}}>
            {props.onOrders==false ? 
                <Link href={"/" as Href} dismissTo>
                    <View style={styles.navButton}>
                        <Image style={styles.navImage} source={require("../../assets/images/back-icon.png")}/>
                    </View>
                </Link>:<></>
            }
        </View>

        {/* Left side of nav bar*/}
        <View style={{flexDirection:"row", alignItems:"center"}}>

            { props.onOrders ? 
                <>
                    <Link href={"/menu" as Href} style={{marginRight:10}}>
                        <View style={[styles.navButton,{backgroundColor:ZORGO_PURPLE}]}>
                            <Image style={styles.navImage} source={require("../../assets/images/plus-icon.png")}/>
                        </View>
                    </Link>

                    <Link href={"/payment" as Href} style={{marginRight:10}}>
                        <View style={[styles.navButton,{backgroundColor:"#10b981"}]}>
                            <Text style={{color:"white", fontSize:16, fontWeight:"600"}}>💳</Text>
                        </View>
                    </Link>:<></>



                    <Link href={"/settings"}>
                        <View style={styles.navButton}>
                            <Image style={styles.navImage} source={require("../../assets/images/settings-icon.png")}/>
                        </View>
                    </Link>
                </>:<></>  
            }      

        </View>
    </View>
    )
}

const styles = StyleSheet.create({
    container:{
        backgroundColor:"rgb(245,245,245)",
        padding:10,
        paddingLeft:30,
        paddingRight:30,
        borderBottomColor:"rgba(0,0,0,0.1)",
        borderBottomWidth:0,
        flexDirection:"row",
        alignItems:"center",
        justifyContent:"space-between"
    },

    navButton:{
        padding:15,
        backgroundColor:"rgba(0,0,0,.05)",
        borderRadius:22,
    },

    navImage:{
        width:25,
        height:25,
    },

    newButton:{
        fontWeight:700,
        fontSize:18,
        backgroundColor:ZORGO_PURPLE,
        color:"rgb(255,255,255)",
        padding:15,
        paddingLeft:20,
        paddingRight:20,
        borderRadius:20,
        marginRight:10
    }


    
});

export default Navbar;