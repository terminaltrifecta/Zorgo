import "../../global.css";
import {
    Text,
    TouchableOpacity,
    View,
    Image,
    TextInput,
    Pressable,
    Modal,
    FlatList
} from "react-native";

import { useState } from "react";
import * as ScreenOrientation from "expo-screen-orientation";
import { useRouter } from "expo-router";
import { Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { twMerge } from "tailwind-merge";

if (Platform.OS !== "web") {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
}

// modal for entering custom amounts (for tipping and splitting by price)
function CustomAmountModal(
    {open, setOpen, amountString, setAmountString, confirm}
    :{open:boolean, setOpen:(value:boolean)=>void, amountString:string, setAmountString:(value:string)=>void, confirm:()=>void}){

    const [showWarning,setShowWarning] = useState(false);

    const checkInput  = () => {
        if(amountString.length == 0){
            setShowWarning(true);
            return
        }
        let inputToNumber = 0;
        try{
            inputToNumber = parseFloat(amountString);
        }catch{
            setShowWarning(true);
            return
        }

        if(inputToNumber < 0) {
            setShowWarning(true)
            return
        }
        setShowWarning(false);
        confirm();
        setOpen(false);
    }

    return (
        <Modal
            visible={open}
            transparent={true}
            animationType="none"
            onRequestClose={()=>setOpen(false)}
        >
            <TouchableOpacity
                className="flex-1 justify-center items-center bg-black/30"
                activeOpacity={1}
                onPress={() => setOpen(false)}
            >
                <View className="w-1/3 bg-white p-2.5 rounded-[18px] shadow-lg">
                    {showWarning && <Text>Invalid amount. Try again</Text>}
                    <TextInput 
                        value={amountString}
                        keyboardType="numeric"
                        onChangeText={setAmountString}
                        placeholder="Enter custom amount..."
                        className="px-2.5 border-2 rounded-[10px] border-[rgba(75,75,100,0.15)]"
                    />
                    <Pressable 
                        className="p-2.5 bg-primary rounded-[10px] mt-2.5 shadow-lg"
                        onPress={()=>checkInput()}    
                    >
                        <Text className="text-primaryText text-center text-lg font-semibold">Confirm</Text>
                    </Pressable>
                </View>
            </TouchableOpacity>

        </Modal>
    )
}

// the buttons that are used for tipping
function TippingUI({total, setTip}:{total:number, setTip:(tip:number)=>void}){
    const [tipPercent,setTipPercent] = useState(-1);

    const [customModalOpen, setCustomModalOpen] = useState(false);
    const [customTipString,setCustomTipString] = useState("");
    const confirmCustomTip = () => {
        const percent = parseFloat(parseFloat(customTipString).toFixed(2))/total;
        confirmTip(percent);
    }


    const confirmTip = (percent:number) => {
        setTipPercent(percent);
        setTip(percent);
    }

    return (
        <>
            <Text className="text-xl text-center my-2.5 text-[rgba(75,75,100,0.5)]">Choose an amount to tip.</Text>
            <View className="w-3/5 mx-auto flex-row">

                <Pressable 
                    onPress={() => confirmTip(.2)}
                    className={twMerge(
                        "flex-1 p-4 rounded-[18px] justify-center mx-[5px]",
                        tipPercent==.2 ? "bg-[rgb(75,75,100)]" : "bg-[#EBEBEB]"
                    )}
                >
                    <Text className={twMerge("text-center text-base font-semibold", tipPercent==.2 ? "text-white" : "text-[rgb(75,75,100)]")}>20%</Text>
                    <Text className={twMerge("text-center text-base font-semibold opacity-50", tipPercent==.2 ? "text-white" : "text-[rgb(75,75,100)]")}>${(total*.2).toFixed(2)}</Text>

                </Pressable>

                <Pressable 
                    onPress={() => confirmTip(.15)}
                    className={twMerge(
                        "flex-1 p-4 rounded-[18px] justify-center mx-[5px]",
                        tipPercent==.15 ? "bg-[rgb(75,75,100)]" : "bg-[#EBEBEB]"
                    )}
                >
                    <Text className={twMerge("text-center text-base font-semibold", tipPercent==.15 ? "text-white" : "text-[rgb(75,75,100)]")}>15%</Text>
                    <Text className={twMerge("text-center text-base font-semibold opacity-50", tipPercent==.15 ? "text-white" : "text-[rgb(75,75,100)]")}>${(total*.15).toFixed(2)}</Text>

                </Pressable>


                <Pressable 
                    onPress={() => confirmTip(.10)}
                    className={twMerge(
                        "flex-1 p-4 rounded-[18px] justify-center mx-[5px]",
                        tipPercent==.10 ? "bg-[rgb(75,75,100)]" : "bg-[#EBEBEB]"
                    )}
                >
                    <Text className={twMerge("text-center text-base font-semibold", tipPercent==.10 ? "text-white" : "text-[rgb(75,75,100)]")}>10%</Text>
                    <Text className={twMerge("text-center text-base font-semibold opacity-50", tipPercent==.10 ? "text-white" : "text-[rgb(75,75,100)]")}>${(total*.10).toFixed(2)}</Text>

                </Pressable>

                <Pressable 
                    onPress={() => setCustomModalOpen(true)}
                    className={twMerge(
                        "flex-1 p-4 rounded-[18px] justify-center mx-[5px]",
                        ![.20,.15,.10,-1,0].includes(tipPercent) ? "bg-[rgb(75,75,100)]" : "bg-[#EBEBEB]"
                    )}
                >
                    <Text className={twMerge("text-center text-base font-semibold", ![.20,.15,.10,-1,0].includes(tipPercent) ? "text-white" : "text-[rgb(75,75,100)]")}>Custom</Text>
                    {![.20,.15,.10,-1,0].includes(tipPercent) && <Text className="text-center text-base font-semibold text-white opacity-50">${(total*tipPercent).toFixed(2)}</Text>}

                </Pressable>

                <Pressable 
                    onPress={() => confirmTip(0)}
                    className={twMerge(
                        "flex-1 p-4 rounded-[18px] justify-center mx-[5px]",
                        tipPercent==0 ? "bg-[rgb(75,75,100)]" : "bg-[#EBEBEB]"
                    )}
                >
                    <Text className={twMerge("text-center text-base font-semibold", tipPercent==0 ? "text-white" : "text-[rgb(75,75,100)]")}>No tip</Text>
        

                </Pressable>
            </View>

            <CustomAmountModal 
                open={customModalOpen} 
                setOpen={setCustomModalOpen}
                amountString={customTipString}
                setAmountString={setCustomTipString}
                confirm={confirmCustomTip}
            />
        </>
    )
}

export default function Index() {

    const router = useRouter();

    // the tip percent is constantly tracked here
    const [tip, setTip] = useState(0);

    // dummy data
    const [totalRemaining,setTotalRemaining] = useState(100); // these should initially be the same, assuming the customer will be paying in one go
    const [partialPayment,setPartialPayment] = useState(100);
    

    const cart = [
        {"name":"Lunch Item 1", "rules":"rules blah blah blah", "price":20, "count":1},
        {"name":"Dinner Item 1", "rules":"rules blah blah bla rules blah blah bla rules blah blah bla ", "price":20, "count":2},
    ];
    
    const splitCart = []; // we break up items with multiple counts
    for(let i = 0; i < cart.length; i++){
        for(let j = 0; j < cart[i]["count"]; j++){
            splitCart.push({ "name" : cart[i]["name"], "rules" : cart[i]["rules"], "price" : cart[i]["price"] });
        }
    }

    const listOfFalses:Boolean[] = [];
    for(let i = 0; i < splitCart.length; i++) listOfFalses.push(false);

    const [purchasedItems, setPurchaseItems] = useState(listOfFalses); // keep track of which items have been purchased
    const [selectedItems, setSelectedItems] = useState(listOfFalses); // keep track of which items are currently selected to be purchased
    const toggleSelectItem = (index:number) => {
        const temp = [...selectedItems];
        temp[index] = !temp[index];
        setSelectedItems(temp);
    }
    const purchaseSelectedItems = () => {
        const temp = [...purchasedItems];
        for(let i = 0; i < temp.length; i++){
            if(selectedItems[i]) temp[i] = true;
        }
        setPurchaseItems(temp);
        setSelectedItems(listOfFalses);
    }
    

    
    
    // the page is broken up into different states to handle payment process flow
    const [pageState,setPageState] = useState(0);

    // PAYING IN FULL
    // 0 - tipping and choosing between cash or card
    // 1 - swipe/tap prompt for payment
    // 2 - payment successful, return to orders page
    // 3 - payment unsuccessful, return to state 1
    
    // SPLITTING BY PRICE
    // 4 - display remaing cost and options for splitting
    // 5 - tipping and choosing between cash or card
    // 6 - swipe/tap prompt for payment
    // 7 - payment successful, return to state 4
    // 8 - payment unsuccessful, return to state 6

    // SPLITTING BY ITEM
    // 9 - display items to be selected
    // 10 - tipping and choosing between cash or card
    // 11 - swipe/tap prompt for payment
    // 12 - payment successful, return to state 9
    // 13 - pyament unsuccessful, return to state 11




    // modal for entering custom price split
    const [customModalOpen, setCustomModalOpen] = useState(false);
    const [customPrice, setCusomPrice] = useState(0);
    const [customPriceString,setCustomPriceString] = useState("");

    
    // The customer is choosing their tip amount and whether they are paying by cash or card.
    if(pageState == 0 || pageState == 5 || pageState == 10){

        // if there's nothing left to pay, return to index
        if(parseFloat(totalRemaining.toFixed(2)) <= 0) router.navigate("/");

        const proceedToPayment = () => {
            if(pageState == 0) setPageState(1);
            if(pageState == 5) setPageState(6);
            if(pageState == 10) setPageState(11);
        }

        const payInCash = () => {
            if(pageState == 0) setPageState(2);
            if(pageState == 5) setPageState(7);
            if(pageState == 10) setPageState(12);
        }

        const cancel = () => {
            if(pageState == 0) router.navigate("/");
            if(pageState == 5) setPageState(4);
            if(pageState == 10) setPageState(9);
        }

        return (
        
                
            
            <SafeAreaProvider className="flex-1 bg-white p-[30px]">

                
                <View className="flex-row items-center mt-2.5 w-1/4">

                    <TouchableOpacity 
                        className="w-[30px] h-[30px] mr-2.5"
                        onPress={()=>cancel()}
                    >
                        <Image
                            style={{width:30, height:30}}
                            source={require("../../assets/images/back-icon.png")}
                        />
                    </TouchableOpacity>

                    {pageState ==0 ?
                    <TouchableOpacity
                        className="flex-1 p-2 rounded-[18px] bg-[#EBEBEB] mr-1.5"
                        onPress={()=>setPageState(4)}
                    >
                        <Text className="text-center text-xs font-semibold text-[rgb(75,75,100)]">Split by Price</Text>
                    </TouchableOpacity>:<></>}

                    {pageState == 0 ? 
                    <TouchableOpacity
                        className="flex-1 p-2 rounded-[18px] bg-[#EBEBEB]"
                        onPress={()=>setPageState(9)}
                    >
                        <Text className="text-center text-xs font-semibold text-[rgb(75,75,100)]">Split by Item</Text>
                    </TouchableOpacity>:<></>}

                </View>

                <View className="justify-around flex-1">

                    <View>
                        <Text className="text-[128px] font-semibold text-[rgb(75,75,100)] text-center">${partialPayment.toFixed(2)}</Text>
                        <TippingUI total={partialPayment} setTip={setTip}/>
                    </View>

                    <View className="w-1/3 mx-auto">

                        <Pressable
                            className="p-[15px] rounded-[18px] bg-primary shadow-lg"
                            onPress={()=>proceedToPayment()}
                        >
                            <Text className="text-xl font-semibold text-center text-primaryText">Proceed to Payment</Text>
                        </Pressable>

                        <Pressable
                            className="p-[15px] rounded-[18px] bg-transparent pt-0 mt-2.5"
                            onPress={()=>payInCash()}
                        >
                            <Text className="text-center text-base text-[rgba(75,75,100,0.5)]">Customer paid in cash</Text>
                        </Pressable>

                    </View>

                </View>


            </SafeAreaProvider>
            
            
        )
    }

    // The customer is prompted to swipe/tap/insert
    else if(pageState == 1 || pageState == 6 || pageState == 11){
        
        const cancel = () => {
            if(pageState == 1) setPageState(0);
            if(pageState == 6) setPageState(5);
            if(pageState == 11) setPageState(10);
        }
        
        const successfulPay = () => {
            if(pageState == 1) setPageState(2);
            if(pageState == 6) setPageState(7);
            if(pageState == 11) setPageState(12);
        }

        const unsuccessfulPay = () => {
            if(pageState == 1) setPageState(3);
            if(pageState == 6) setPageState(8);
            if(pageState == 11) setPageState(13);
        }
        return (
            <SafeAreaProvider className="flex-1 bg-white p-[30px]">

                <TouchableOpacity 
                    className="w-[30px] h-[30px] mr-2.5"
                    onPress={()=>cancel()}
                >
                    <Image
                        style={{width:30, height:30}}
                        source={require("../../assets/images/back-icon.png")}
                    />
                </TouchableOpacity>

                <View className="flex-1 justify-around">

                    <Image
                        className="mx-auto"
                        style={{ width: 150, height: 150 }}
                        source={require("../../assets/images/tap-card.png")}
                    />
                    <View>
                        <Text className="text-[60px] font-semibold text-[rgb(75,75,100)] text-center">${(partialPayment * (1 + tip)).toFixed(2)}</Text>
                        <Text className="text-[40px] font-semibold text-[rgb(75,75,100)] text-center">Swipe, tap, or insert</Text>

                        {/*for testing */}
                        <View className="flex-row mx-auto mt-2.5">
                            <Pressable 
                                className="p-2.5 bg-[#EBEBEB] mr-2.5"
                                onPress={()=>successfulPay()}    
                            >
                                <Text className="text-[rgb(75,75,100)]">Simulate successful tap</Text>
                            </Pressable>

                            <Pressable 
                                className="p-2.5 bg-[#EBEBEB]"
                                onPress={()=>unsuccessfulPay()}  
                            >
                                <Text className="text-[rgb(75,75,100)]">Simulate unsuccessful tap</Text>
                            </Pressable>
                        </View>
                    </View>
                

                </View>
            </SafeAreaProvider>
            
        )
    }

    // The payment was successful
    else if(pageState == 2 || pageState == 7 || pageState == 12){
        const escapePayment = () => {

            // subtract the partial payment from the remaining
            const left = totalRemaining - partialPayment;
            setTotalRemaining(left);
            setPartialPayment(left);
            setTip(0);

            if(pageState == 2)setPageState(0);
            if(pageState == 7) setPageState(4);
            if(pageState == 12){
                purchaseSelectedItems();
                setPageState(9);
            }
        }
        return (
            <SafeAreaProvider className="flex-1">
                <Pressable 
                    className="flex-1 bg-[rgb(67,255,157)] justify-center"
                    onPress={()=>escapePayment()}
                >
                    <Image
                        className="mx-auto mb-5"
                        style={{ width: 150, height: 150}}
                        source={require("../../assets/images/thumb-up.png")}
                    />
                    <Text className="text-[30px] text-white text-center font-semibold">Payment Successful!{"\n"}Tap anywhere to continue.</Text>
                </Pressable>
            </SafeAreaProvider>
        )
    }

    // Payment was unsuccessful :(
    else if(pageState == 3 || pageState == 8 || pageState == 13){
        const tryPaymentAgain = () => {
            if(pageState == 3) setPageState(1);
            if(pageState == 8) setPageState(6);
            if(pageState == 13) setPageState(11);
        }
        return (
            <SafeAreaProvider className="flex-1">
                <Pressable 
                    className="flex-1 bg-[rgb(255,67,67)] justify-center"
                    onPress={()=>tryPaymentAgain()}
                >
                    <Image
                        className="mx-auto mb-5"
                        style={{ width: 150, height: 150, transform:[{ scaleY: -1 }]}}
                        source={require("../../assets/images/thumb-up.png")}
                    />
                    <Text className="text-[30px] text-white text-center font-semibold">Something went wrong...{"\n"}Tap anywhere to continue.</Text>
                </Pressable>
            </SafeAreaProvider>
        )
    }

    // The current paying customer chooses how to split the remaining cost
    else if(pageState == 4){

        // if there's nothing left to pay, return to index
        if(parseFloat(totalRemaining.toFixed(2)) <= 0) router.navigate("/");

        const cancel = () => {
            setPageState(0);
        }        

        const payPrice = (price:number) => {
            setPartialPayment(price);
            setPageState(5);
        }

        const confirmCustom = () => {
            setCusomPrice(parseFloat(parseFloat(customPriceString).toFixed(2)));
            payPrice(parseFloat(parseFloat(customPriceString).toFixed(2)));
        }
        

        return (
            <>
            <SafeAreaProvider className="flex-1 bg-white p-[30px]">

                <TouchableOpacity 
                    className="w-[30px] h-[30px] mr-2.5"
                    onPress={()=>cancel()}
                >
                    <Image
                        style={{width:30, height:30}}
                        source={require("../../assets/images/back-icon.png")}
                    />
                </TouchableOpacity>
                
                <View className="flex-1 justify-around">
                
                    <Text className="text-[128px] font-semibold text-[rgb(75,75,100)] text-center">${totalRemaining.toFixed(2)}</Text>

                    <View className="w-1/2 mx-auto">

                        <View className="flex-row mb-2.5">

                            <Pressable
                                className="flex-1 p-[15px] rounded-[18px] justify-center mx-[5px] bg-primary shadow-lg"
                                onPress={()=>payPrice(totalRemaining)}
                            >
                                <Text className="text-center text-base font-semibold text-white">Pay remainder</Text>
                                <Text className="text-center text-base font-semibold text-white opacity-50">${totalRemaining.toFixed(2)}</Text>
                            </Pressable>
                            
                            <Pressable
                                className="flex-1 p-[15px] rounded-[18px] justify-center mx-[5px] bg-[rgb(75,75,100)]"
                                onPress={()=>payPrice(totalRemaining/2)}
                            >
                                <Text className="text-center text-base font-semibold text-white">Pay half</Text>
                                <Text className="text-center text-base font-semibold text-white opacity-50">${(totalRemaining/2).toFixed(2)}</Text>
                            </Pressable>

                            <Pressable
                                className="flex-1 p-[15px] rounded-[18px] justify-center mx-[5px] bg-[rgb(75,75,100)]"
                                onPress={()=>setCustomModalOpen(true)}
                            >
                                <Text className="text-center text-base font-semibold text-white">Pay custom</Text>
                            </Pressable>


                        </View>


                    </View>
                </View>
            </SafeAreaProvider>

            <CustomAmountModal 
                open={customModalOpen} 
                setOpen={setCustomModalOpen}
                amountString={customPriceString}
                setAmountString={setCustomPriceString}
                confirm={confirmCustom}
            />
            </>
        )
    }

    // The customer is splitting the order by item and is choosing which items to pay for
    else if(pageState == 9){

        // if there's no items left, return to index
        let nothingLeft = true;
        for(let i of purchasedItems){
            if(!i) nothingLeft = false;
        }
        if(nothingLeft) router.navigate("/");

        const cancel = () => {
            setPageState(0);
        }

        // track cost of selected items
        let cost = 0;
        for(let i = 0; i < selectedItems.length; i++){
            if(selectedItems[i]) cost += splitCart[i].price;
        }


        return (
            <SafeAreaProvider className="flex-row flex-1 bg-white">
                
                <View className="flex-1 border-r-2 border-r-[rgba(75,75,100,0.15)] p-[30px]">
                    <TouchableOpacity 
                        className="w-[30px] h-[30px] mr-2.5"
                        onPress={()=>cancel()}
                    >
                        <Image
                            style={{width:30, height:30}}
                            source={require("../../assets/images/back-icon.png")}
                        />
                    </TouchableOpacity>

                    <Text className="text-[rgb(75,75,100)] text-[30px] text-center font-semibold mb-5">Remaining Items</Text>

                    <FlatList
                        data={splitCart}
                        renderItem={({ item, index }) => 
                            
                            <>
                            { !purchasedItems[index]?
                            <Pressable
                                key={index}
                                className={twMerge(
                                    "p-5 bg-white mb-5 rounded-[18px] w-[70%] mx-auto border-2 border-[rgba(75,100,100,0.1)] shadow-md",
                                    selectedItems[index]==true ? "bg-[#EBEBEB] shadow-none" : ""
                                )}
                                onPress={() => toggleSelectItem(index)}
                            >
                                
                                <View className="flex-row items-center mb-2.5">
                                    <Text className="text-xl text-[rgb(75,75,100)] font-semibold mr-5 flex-1">{item.name}</Text>
                                    <Text className="text-base text-[rgba(75,75,100,0.5)] font-semibold">${item.price.toFixed(2)}</Text>
                                </View>

                                <Text className="text-base text-[rgba(75,75,100,0.5)] w-[200px]">{item.rules}</Text>

                            </Pressable>:<></>}
                            </>
                        }
                    />
                </View>

                {/* right side */}
                <View className="flex-1 justify-center">
                    <View>
                        <Text className="text-[128px] font-semibold text-[rgb(75,75,100)] text-center">${cost.toFixed(2)}</Text>
                        
                        {cost > 0 ?
                        <Pressable
                            className="p-[15px] rounded-[18px] bg-primary w-1/2 mx-auto mt-5 shadow-lg"
                            onPress={()=>{setPartialPayment(cost);setPageState(10)}}
                        >
                            <Text className="text-xl font-semibold text-center text-primaryText">Proceed to Payment</Text>
                        </Pressable>:<></>}
                    </View>
                </View>

            </SafeAreaProvider>
        )
    }

    else{
        return <Text>Not done yet!</Text>
    }
}