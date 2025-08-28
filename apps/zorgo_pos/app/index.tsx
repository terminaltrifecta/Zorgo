import { SafeAreaView, StyleSheet, Text, TouchableOpacity, FlatList, View, TextInput, Image } from "react-native";
import { Link } from "expo-router";

import { useState, useEffect } from "react"; 

const ZORGO_PURPLE = "rgb(153,67,233)";

export default function Index() {

  // update time and date
  const [currentDate, setCurrentDate] = useState(new Date());
  
  useEffect(() => {
    const timerId = setInterval(() => {
      setCurrentDate(new Date());
    }, 60000);

    return () => clearInterval(timerId);
  }, []);

  const formattedDate = currentDate.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const formattedTime = currentDate.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });


  return (

    
    

    <SafeAreaView style={styles.body}>
        {/* Date and time */}
        <View style={{alignItems:"center"}}>
          <Text style={styles.date}>{formattedDate}</Text>
          <Text style={styles.time}>{formattedTime}</Text>
        </View>

        {/* Nav buttons */}
        <View>

          <View style={styles.navRow}>

            
              <TouchableOpacity style={styles.navButton}>
                <Link href="/menu">
                <Image style={styles.navImage} source={require("../assets/images/menu-icon.png")} />
                </Link>
              </TouchableOpacity>
    

            <TouchableOpacity style={styles.navButton}>
              <Image style={styles.navImage} source={require("../assets/images/orders-icon.png")} />
            </TouchableOpacity>

          </View>

          <View style={styles.navRow}>

            <TouchableOpacity style={styles.navButton}>
              <Image style={styles.navImage} source={require("../assets/images/devices-icon.png")} />
            </TouchableOpacity>

            <TouchableOpacity style={styles.navButton}>
              <Image style={styles.navImage} source={require("../assets/images/users-icon.png")} />
            </TouchableOpacity>

        
          </View>

        </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  body:{
    flex:1,
    justifyContent:"space-evenly",
    alignItems:"center",
    width:"100%",
    backgroundColor:"rgb(247,247,247)",
  },

  navImage:{
    width:80,
    height:80
  },

  navButton:{
    backgroundColor:ZORGO_PURPLE,
    borderRadius:40,
    padding:20,
    margin:20
  },

  navRow:{
    flexDirection:"row",
  },

  logoText:{
    fontWeight:800,
    fontSize:35,
    color:"rgb(153,67,233)",
  },

  date:{
    fontWeight:800,
    color:"rgb(50,50,50)",
    fontSize:25
  },
  time:{
    color:"rgb(50,50,50)",
    fontWeight:800,
    fontSize:70
  }
})
