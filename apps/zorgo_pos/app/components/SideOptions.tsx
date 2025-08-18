import { View, Text, StyleSheet, TouchableOpacity } from "react-native";

interface SideOptionsProps {
    menu: any;
    currentlyOn: string;
}

const SideOptions = (props: SideOptionsProps) => {
  return (
    <View style={styles.container}>
        {props.menu.map((item:any, index:number) => (
            <TouchableOpacity key={index} 
            style={props.currentlyOn === item.name ? styles.optionContainerSelected : styles.optionContainer}>

                <Text style={props.currentlyOn === item.name? styles.optionTextSelected : styles.optionText}>{item.name}</Text>
            </TouchableOpacity>
        
        ))}
    </View>
  )
}

const styles = StyleSheet.create({
    container:{
        flex:1,
    },

    optionContainer:{
        padding:10,
    },

    optionContainerSelected:{
        padding:10,
        backgroundColor:"rgba(153,67,233,0.5)",
        borderRadius:8,
    },

    optionText:{
        fontSize:15,
        fontWeight:500,
        color:"rgb(50,50,50)"
    },

    optionTextSelected:{
        color:"rgb(255,255,255)",
        fontSize:15,
        fontWeight:500
    }
});

export default SideOptions;