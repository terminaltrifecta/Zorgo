import { Link, useRouter} from "expo-router";
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from "./components/Image";
import { Text, View, TextInput,Pressable, TouchableOpacity, TouchableHighlight, StyleSheet, ScrollView, FlatList} from "react-native";
import NumpadKey from "./components/NumpadKey";
import NumberInputBox from "./components/NumberInputBox";
import { useState, useCallback, useRef} from "react";
import type { ViewToken } from "react-native";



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

    const flatListRef = useRef<FlatList<any>>(null);
    const handleScrollToIndex = (index: number) => {
      flatListRef.current?.scrollToIndex({ animated: true, index: index });
    };

    
    const onViewableItemsChanged = useCallback(
        (info: { viewableItems: ViewToken<{ name: string; items: { name: string; description: string; price: number; imageUrl: string; }[]; }>[]; changed: ViewToken<{ name: string; items: { name: string; description: string; price: number; imageUrl: string; }[]; }>[] }) => {
            if (
                info.viewableItems.length > 0 &&
                typeof info.viewableItems[0].index === "number" &&
                info.viewableItems[0].index !== null
            ) {
                setCategory(info.viewableItems[0].index);
            }
        },
        []
    );

    const router = useRouter();

    return (
        <SafeAreaView className="flex-1 bg-white">

            {/* top navbar */}
            <View className="p-[20px] bg-zorgoPurple  border-b-[1px] border-b-white">

                <Text className="mb-[20px] ml-[5px] text-[40px] text-white font-bold">Welcome back, {customerName}</Text>

                <View className="flex-row items-center justify-center">



                    {/* search bar*/}
                    <TextInput 
                    placeholder="Search items..." 
                    placeholderTextColor={"rgba(0,0,0,0.4)"} 
                    value={search} onChangeText={setSearch} 
                    className="flex-1 bg-white rounded-[20px] h-[60px] pl-[20px] text-[18px] text-fontColor"
                    style={styles.shadow}/>
                        
                </View>

                {/* Category selector */}
                <FlatList
                className="mt-[30px] overflow-visible"
                horizontal= {true}
                data = {categoryNames}
                renderItem ={ ({item,index}) =>{
                    return (
                        
                        <TouchableOpacity
                        key ={index}
                        style={index == category ? styles.shadow:{}}
                        className={"rounded-[15px] p-[10px] pl-[20px] pr-[20px] mr-[20px] h-[60px] justify-center" + (index == category ?" bg-[rgb(100,42,153)]" : " bg-[rgb(255,255,255)]")}
                        onPress={() => handleScrollToIndex(index)}>

                            <Text className={"font-semibold text-[20px]" + (index == category ? " text-white" : " text-fontColor")}>{menu[index].name}</Text>
                            
                        </TouchableOpacity>
                    )
                } }

                />
            </View>

            {/* the actual menu items */}

            {/* iterates through each category */}
            <FlatList
            ref={flatListRef}
            className="flex-1 m-auto w-[100%] p-[50px]"
            viewabilityConfig={{itemVisiblePercentThreshold:50}}
            onViewableItemsChanged={onViewableItemsChanged}
            data = {menu}
            renderItem ={ ({item,index}) => {

                {/* we unfortunately have to split the items into rows of 3 so we can have custom even spacing */}
                const rows = [];
                let curRow = []
                for(let i = 0; i < item.items.length; i++){
                    if(curRow.length == 3){
                        rows.push(curRow);
                        curRow = [];
                    }
                    if(item.items[i].name.toLowerCase().includes(search.toLowerCase())) curRow.push(item.items[i]);

                }
                while(curRow.length < 3) curRow.push("none");
                rows.push(curRow);

                return (
                    <>
                    <Text className="text-[35px] font-bold mb-[30px] text-fontColor">{item.name}</Text>
                    {/* iterates through each row */}
                    <FlatList
                    data = {rows}
                    renderItem ={ ({item, index}) => {
                        return (

                            <View className="flex-row justify-between w-[100%]">
                                {item.map(cur => (
                                    typeof cur === "string" ? (
                                        <View className="bg-transparent w-[210px] rounded-[15px]" />
                                    ) : (
                                        <TouchableOpacity className="bg-white rounded-[15px] mb-[50px]" style={styles.shadow}>
                    
                                            <Image className="w-[210px] h-[210px] rounded-[15px]" source={require("./assets/images/placeholder-item.png")} />
                                            <View className="p-[15px] w-[210]">
                                                <Text className=" text-fontColor text-[20px] font-semibold">{cur.name}</Text>
                                                <Text className=" text-[rgba(75,75,100,0.5)] mt-[10px] mb-[5px]">{cur.description}</Text>
                                                <Text className=" text-fontColor text-[18px] font-semibold text-right">${(cur.price).toFixed(2)}</Text>
                                            </View>
                                        </TouchableOpacity>
                                    )
                                ))}
                            </View>
                            
                           
                        )
                    }}
                    />
                    </>
                    
                )
            }}
            />

            {/* footer */}
            <View className="p-[20px]  border-t-2 border-[rgb(0,0,0,0.0)]">
                <TouchableOpacity className="flex-row justify-between p-[20px] pl-[40px] pr-[40px] bg-zorgoPurple w-[80%] m-auto rounded-[20px]" style={styles.shadow}>
                    
                    <View className="flex-row itmes-center">
                        <Image  className="w-[40px] h-[40px] mr-[10px]" source={require("./assets/images/cart.png")}/>
                        <Text className="text-white text-[25px] font-semibold">View Cart</Text>
                    </View> 

                    <Text className="text-white text-[25px] font-semibold">3 items</Text>
                </TouchableOpacity>
            </View>
        </SafeAreaView>
    
    );
}

const styles = StyleSheet.create({
    shadow:{
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 10,
        elevation:10
    }
})