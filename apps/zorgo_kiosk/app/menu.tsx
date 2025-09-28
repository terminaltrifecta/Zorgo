import { Link, useRouter} from "expo-router";
import { SafeAreaView, Text, View, TextInput, Image, Pressable, TouchableOpacity, TouchableHighlight, StyleSheet, ScrollView, FlatList} from "react-native";
import NumpadKey from "./components/NumpadKey";
import NumberInputBox from "./components/NumberInputBox";
import { useState } from "react";


// dummy data
const customerName = "Shiloh";
const menu = [
  {
    name:"Breakfast",
    items: [
      {name:"Breakfast Option 1", description:"This is a description blah blah blah", price: 7.00, imageUrl:"https://www.tacobell.com/images/22963_beef_grilled_cheese_burrito_640x650.jpg"},
      {name:"Breakfast Option 2", description:"This is a description blah blah blah",price: 7.00, imageUrl:"https://www.tacobell.com/images/22963_beef_grilled_cheese_burrito_640x650.jpg"},
      {name:"Breakfast Option 3", description:"This is a description blah blah blah",price: 7.00, imageUrl:"https://www.tacobell.com/images/22963_beef_grilled_cheese_burrito_640x650.jpg"},
      {name:"Breakfast Option 4", description:"This is a description blah blah blah",price: 7.00, imageUrl:"https://www.tacobell.com/images/22963_beef_grilled_cheese_burrito_640x650.jpg"}
    ]
  },

  {
    name:"Burritos",
    items: [
      {name:"BR1", description:"This is a description blah blah blah", price: 7.50, imageUrl:"https://www.tacobell.com/images/22963_beef_grilled_cheese_burrito_640x650.jpg"},
      {name:"BR2", description:"This is a description blah blah blah", price: 7.00, imageUrl:"https://www.tacobell.com/images/22963_beef_grilled_cheese_burrito_640x650.jpg"},
      {name:"BR3", description:"This is a description blah blah blah",price: 7.00, imageUrl:"https://www.tacobell.com/images/22963_beef_grilled_cheese_burrito_640x650.jpg"},
      {name:"BR4", description:"This is a description blah blah blah",price: 7.00, imageUrl:"https://www.tacobell.com/images/22963_beef_grilled_cheese_burrito_640x650.jpg"}
    ]
  },

  {
    name:"Quesadillas",
    items: [
      {name:"QS1", description:"This is a description blah blah blah",price: 7.00, imageUrl:"https://www.tacobell.com/images/22963_beef_grilled_cheese_burrito_640x650.jpg"},
      {name:"QS2", description:"This is a description blah blah blah",price: 7.00, imageUrl:"https://www.tacobell.com/images/22963_beef_grilled_cheese_burrito_640x650.jpg"},
      {name:"QS3", description:"This is a description blah blah blah",price: 7.00, imageUrl:"https://www.tacobell.com/images/22963_beef_grilled_cheese_burrito_640x650.jpg"},
      {name:"QS4", description:"This is a description blah blah blah",price: 7.00, imageUrl:"https://www.tacobell.com/images/22963_beef_grilled_cheese_burrito_640x650.jpg"}
    ]
  },
]

export default function Name() {

    const categoryNames = [];
    for(let i of menu) categoryNames.push(i.name);

    const [search, setSearch] = useState("");
    const [category, setCategory] = useState(0)
    const router = useRouter();

    return (
        <SafeAreaView className="flex-1 bg-white">

            {/* top navbar */}
            <View className="p-[30px] pt-[40px] border-b-2 border-[rgb(0,0,0,0.1)]">

                <Text className="mb-[30px] text-[30px] text-fontColor font-semibold">Welcome back, {customerName}</Text>

                <View className="flex-row items-center justify-center">

                    {/* back button */}
                    <TouchableOpacity 
                    className="bg-fontColor p-[10px] rounded-[20px]"
                    style={{elevation:10}}
                    onPress={() => {router.dismissTo("/phone")}}>
                        <Image className = "w-[40px] h-[40px]" source={require("./assets/images/back.png")}/>
                    </TouchableOpacity>

                    {/* search bar*/}
                    <TextInput 
                    placeholder="Search items..." 
                    placeholderTextColor={"rgba(0,0,0,0.4)"} 
                    value={search} onChangeText={setSearch} 
                    className="flex-1 bg-white rounded-[20px] ml-[20px] h-[60px] pl-[20px] text-[18px] text-fontColor"
                    style={{elevation:10}}/>
                        
                </View>

                {/* Category selector */}
                <FlatList
                className="mt-[30px]"
                horizontal= {true}
                data = {categoryNames}
                renderItem ={ ({item,index}) =>{
                    return (
                        
                        <TouchableOpacity
                        key ={index}
                        className={"rounded-[15px] p-[10px] pl-[20px] pr-[20px] mr-[20px]" + (index == category ?" bg-zorgoPurple" : " bg-[rgb(240,240,240)]")}
                        onPress={() => {setCategory(index)}}>

                            <Text className={"font-semibold text-[20px]" + (index == category ? " text-white" : " text-fontColor")}>{menu[index].name}</Text>
                            
                        </TouchableOpacity>
                    )
                } }

                />
            </View>

            {/* the actual menu items */}
            <FlatList
            className="flex-1 m-auto pt-[30px] overflow-visible"
            numColumns={3}
            data = {menu[category].items}
            renderItem ={ ({item,index}) => {

                return (
                    item.name.toLocaleLowerCase().includes(search.toLowerCase())?
                    <TouchableOpacity className="bg-white p-[15px] m-[20px] rounded-[20px]" style={{elevation:10}}>
                        <Text className="w-[160px] text-fontColor text-[18px] font-semibold">{item.name}</Text>
                        <Text className="w-[160px] text-[rgba(75,75,100,0.5)] mt-[10px] mb-[10px]">{item.description}</Text>
                        <Image className="w-[160px] h-[160px] rounded-[10px]" source={require("./assets/images/placeholder-item.png")} />
                        <Text className="w-[160px] text-zorgoPurple text-[20px] font-semibold mt-[10px] text-right">${(item.price).toFixed(2)}</Text>
                    </TouchableOpacity>:<></>
                )
            }}
            />

            {/* footer 
            <View className="p-[30px] border-t-2 border-[rgb(0,0,0,0.1)]">
                <TouchableOpacity className="flex-row justify-between p-[20px]">
                    <Text></Text>
                </TouchableOpacity>
            </View>*/}
        </SafeAreaView>
    
    );
}

const styles = StyleSheet.create({
    numpad:{
        borderRadius:30,
        elevation:5,
        overflow:"hidden",
        backgroundColor:"white",
        margin:5,
    }
})