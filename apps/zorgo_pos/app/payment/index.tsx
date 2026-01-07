import "../../global.css";
import {
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
    Image,
    TextInput,
    Pressable,
    Modal,
    FlatList
} from "react-native";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import * as ScreenOrientation from "expo-screen-orientation";
import { Link , useRouter} from "expo-router";
import { Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import parseErrorStack from "react-native/Libraries/Core/Devtools/parseErrorStack";


const BLACK = "rgb(75,75,100)";
const BLACK_50 = "rgba(75,75,100,.5)";
const BLACK_15 = "rgba(75,75,100,.15)";
const SECONDARY_BG = "rgb(235,235,235)";


if (Platform.OS !== "web") {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
}

// modal for entering custom amounts (for tipping and splitting by price)
function CustomAmountModal(
    {open, setOpen, amountString, setAmountString, confirm}
    :{open:boolean, setOpen:(value:boolean)=>void, amountString:string, setAmountString:(value:string)=>void, confirm:()=>void}){

    const PRIMARY = "rgb(157,67,255)";
    const ON_PRIMARY = "white";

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
                style={styles.dropdownOverlay}
                activeOpacity={1}
                onPress={() => setOpen(false)}
            >
                <View style={[{width:"33%", backgroundColor:"white", padding:10, borderRadius:18}, styles.darkShadow]}>
                    {showWarning?<Text>Invalid amount. Try again</Text>:<></>}
                    <TextInput 
                        value={amountString}
                        keyboardType="numeric"
                        onChangeText={setAmountString}
                        placeholder="Enter custom amount..."
                        style={{paddingHorizontal: 10,borderWidth: 2,borderRadius: 10,borderColor:"rgb(75,75,100,.15)"}}
                    />
                    <Pressable 
                        style={[{padding:10, backgroundColor:PRIMARY, borderRadius:10, marginTop:10},styles.darkShadow]}
                        onPress={()=>checkInput()}    
                    >
                        <Text style={{color:ON_PRIMARY, textAlign:"center", fontSize:18, fontWeight:600}}>Confirm</Text>
                    </Pressable>
                </View>
            </TouchableOpacity>

        </Modal>
    )
}

// the buttons that are used for tipping
function TippingUI({total, setTip}:{total:number, setTip:(tip:number)=>void}){
    const SECONDARY_BG = "rgb(235,235,235)";
    const BLACK = "rgb(75,75,100)";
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
            <Text style={{fontSize:20, textAlign:"center", marginVertical:10, color:BLACK_50}}>Choose an amount to tip.</Text>
            <View style={{width:"60%", marginHorizontal:"auto", flexDirection:"row"}}>

                <Pressable 
                    onPress={() => confirmTip(.2)}
                    style={[styles.priceSplitButton,tipPercent==.2?{backgroundColor:BLACK}:{backgroundColor:SECONDARY_BG}]}
                >
                    <Text style={[styles.priceSplitButtonText,tipPercent==.2?{color:"white"}:{color:BLACK}]}>20%</Text>
                    <Text style={[styles.priceSplitButtonSub,tipPercent==.2?{color:"white"}:{color:BLACK}]}>${(total*.2).toFixed(2)}</Text>

                </Pressable>

                <Pressable 
                    onPress={() => confirmTip(.15)}
                    style={[styles.priceSplitButton,tipPercent==.15?{backgroundColor:BLACK}:{backgroundColor:SECONDARY_BG}]}
                >
                    <Text style={[styles.priceSplitButtonText,tipPercent==.15?{color:"white"}:{color:BLACK}]}>15%</Text>
                    <Text style={[styles.priceSplitButtonSub,tipPercent==.15?{color:"white"}:{color:BLACK}]}>${(total*.15).toFixed(2)}</Text>

                </Pressable>


                <Pressable 
                    onPress={() => confirmTip(.10)}
                    style={[styles.priceSplitButton,tipPercent==.10?{backgroundColor:BLACK}:{backgroundColor:SECONDARY_BG}]}
                >
                    <Text style={[styles.priceSplitButtonText,tipPercent==.10?{color:"white"}:{color:BLACK}]}>10%</Text>
                    <Text style={[styles.priceSplitButtonSub,tipPercent==.10?{color:"white"}:{color:BLACK}]}>${(total*.10).toFixed(2)}</Text>

                </Pressable>

                <Pressable 
                    onPress={() => setCustomModalOpen(true)}
                    style={[styles.priceSplitButton,[.20,.15,.10,-1,0].includes(tipPercent)==false?{backgroundColor:BLACK}:{backgroundColor:SECONDARY_BG}]}
                >
                    <Text style={[styles.priceSplitButtonText,[.20,.15,.10,-1,0].includes(tipPercent)==false?{color:"white"}:{color:BLACK}]}>Custom</Text>
                    {[.20,.15,.10,-1,0].includes(tipPercent)==false?<Text style={[styles.priceSplitButtonSub,{color:"white"}]}>${(total*tipPercent).toFixed(2)}</Text>:<></>}

                </Pressable>

                <Pressable 
                    onPress={() => confirmTip(0)}
                    style={[styles.priceSplitButton,tipPercent==0?{backgroundColor:BLACK}:{backgroundColor:SECONDARY_BG}]}
                >
                    <Text style={[styles.priceSplitButtonText,tipPercent==0?{color:"white"}:{color:BLACK}]}>No tip</Text>
        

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


    // style constants, will be plugged into

    const PRIMARY = "rgb(157,67,255)";
    const ON_PRIMARY = "white";
    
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
        
                
            
            <SafeAreaProvider style={{flex: 1,backgroundColor: "white",padding: 30}}>

                
                <View style={{flexDirection:"row", alignItems:"center", marginTop:10, width:"25%"}}>

                    <TouchableOpacity 
                        style={{width:30, height:30, marginRight:10}}
                        onPress={()=>cancel()}
                    >
                        <Image
                            style={{width:30, height:30}}
                            source={require("../../assets/images/back-icon.png")}
                        />
                    </TouchableOpacity>

                    {pageState ==0 ?
                    <TouchableOpacity
                        style={[styles.splitOptionButton,{backgroundColor:SECONDARY_BG, marginRight:5}]}
                        onPress={()=>setPageState(4)}
                    >
                        <Text style={[styles.splitOptionText, {color:BLACK}]}>Split by Price</Text>
                    </TouchableOpacity>:<></>}

                    {pageState == 0 ? 
                    <TouchableOpacity
                        style={[styles.splitOptionButton,{backgroundColor:SECONDARY_BG}]}
                        onPress={()=>setPageState(9)}
                    >
                        <Text style={[styles.splitOptionText, {color:BLACK}]}>Split by Item</Text>
                    </TouchableOpacity>:<></>}

                </View>

                <View style={{justifyContent:"space-around", flex:1}}>

                    <View>
                        <Text style={styles.totalText}>${partialPayment.toFixed(2)}</Text>
                        <TippingUI total={partialPayment} setTip={setTip}/>
                    </View>

                    <View style={{width:"33%", marginHorizontal:"auto"}}>

                        <Pressable
                            style={[styles.proceedButton,{backgroundColor:PRIMARY},styles.darkShadow]}
                            onPress={()=>proceedToPayment()}
                        >
                            <Text style={[styles.proceedButtonText, {color:ON_PRIMARY}]}>Proceed to Payemnt</Text>
                        </Pressable>

                        <Pressable
                            style={[styles.proceedButton,{backgroundColor:"transparent", paddingTop:0,marginTop:10}]}
                            onPress={()=>payInCash()}
                        >
                            <Text style={[styles.proceedButtonText, {color:BLACK_50, fontSize:16, fontWeight:"normal"}]}>Customer paid in cash</Text>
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
            <SafeAreaProvider style={{flex: 1,backgroundColor: "white",padding: 30}}>

                <TouchableOpacity 
                    style={{width:30, height:30, marginRight:10}}
                    onPress={()=>cancel()}
                >
                    <Image
                        style={{width:30, height:30}}
                        source={require("../../assets/images/back-icon.png")}
                    />
                </TouchableOpacity>

                <View style={{flex:1,justifyContent:"space-around"}}>

                    <Image
                        style={{ width: 150, height: 150, marginHorizontal:"auto" }}
                        source={require("../../assets/images/tap-card.png")}
                    />
                    <View>
                        <Text style={[styles.totalText,{fontSize:60}]}>${(partialPayment * (1 + tip)).toFixed(2)}</Text>
                        <Text style={[styles.totalText,{fontSize:40}]}>Swipe, tap, or insert</Text>

                        {/*for testing*/}
                        <View style={{flexDirection:"row", marginHorizontal:"auto", marginTop:10}}>
                            <Pressable 
                                style={{padding:10, backgroundColor:SECONDARY_BG, marginRight:10}}
                                onPress={()=>successfulPay()}    
                            >
                                <Text style={{color:BLACK}}>Simulate successful tap</Text>
                            </Pressable>

                            <Pressable 
                                style={{padding:10, backgroundColor:SECONDARY_BG}}
                                onPress={()=>unsuccessfulPay()}  
                            >
                                <Text style={{color:BLACK}}>Simulate unsuccessful tap</Text>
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
            <SafeAreaProvider style={{flex:1}}>
                <Pressable 
                    style={{flex:1, backgroundColor:"rgb(67, 255, 157)", justifyContent:"center"}}
                    onPress={()=>escapePayment()}
                >
                    <Image
                        style={{ width: 150, height: 150, marginHorizontal:"auto", marginBottom:20}}
                        source={require("../../assets/images/thumb-up.png")}
                    />
                    <Text style={{fontSize:30, color:"white", textAlign:"center", fontWeight:"600"}}>Payment Successful!{"\n"}Tap anywhere to continue.</Text>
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
            <SafeAreaProvider style={{flex:1}}>
                <Pressable 
                    style={{flex:1, backgroundColor:"rgb(255, 67, 67)", justifyContent:"center"}}
                    onPress={()=>tryPaymentAgain()}
                >
                    <Image
                        style={{ width: 150, height: 150, transform:[{ scaleY: -1 }], marginHorizontal:"auto", marginBottom:20}}
                        source={require("../../assets/images/thumb-up.png")}
                    />
                    <Text style={{fontSize:30, color:"white", textAlign:"center", fontWeight:"600"}}>Something went wrong...{"\n"}Tap anywhere to continue.</Text>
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
            <SafeAreaProvider style={{flex: 1,backgroundColor: "white", padding:30}}>

                <TouchableOpacity 
                    style={{width:30, height:30, marginRight:10}}
                    onPress={()=>cancel()}
                >
                    <Image
                        style={{width:30, height:30}}
                        source={require("../../assets/images/back-icon.png")}
                    />
                </TouchableOpacity>
                
                <View style={{flex:1, justifyContent:"space-around"}}>
                
                    <Text style={styles.totalText}>${totalRemaining.toFixed(2)}</Text>

                    <View style={{width:"50%", marginHorizontal:"auto"}}>

                        <View style={{flexDirection:"row",marginBottom:10}}>

                            <Pressable
                                style={[styles.priceSplitButton,{backgroundColor:PRIMARY},styles.darkShadow]}
                                onPress={()=>payPrice(totalRemaining)}
                            >
                                <Text style={styles.priceSplitButtonText}>Pay remainder</Text>
                                <Text style={styles.priceSplitButtonSub}>${totalRemaining.toFixed(2)}</Text>
                            </Pressable>
                            
                            <Pressable
                                style={[styles.priceSplitButton,{backgroundColor:BLACK}]}
                                onPress={()=>payPrice(totalRemaining/2)}
                            >
                                <Text style={styles.priceSplitButtonText}>Pay half</Text>
                                <Text style={styles.priceSplitButtonSub}>${(totalRemaining/2).toFixed(2)}</Text>
                            </Pressable>

                            <Pressable
                                style={[styles.priceSplitButton,{backgroundColor:BLACK}]}
                                onPress={()=>setCustomModalOpen(true)}
                            >
                                <Text style={styles.priceSplitButtonText}>Pay custom</Text>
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
            <SafeAreaProvider style={{flexDirection:"row",flex:1, backgroundColor:"white"}}>
                
                <View style={{flex:1, borderRightColor:BLACK_15, borderRightWidth:2, padding:30}}>
                    <TouchableOpacity 
                        style={{width:30, height:30, marginRight:10}}
                        onPress={()=>cancel()}
                    >
                        <Image
                            style={{width:30, height:30}}
                            source={require("../../assets/images/back-icon.png")}
                        />
                    </TouchableOpacity>

                    <Text style={{color:BLACK, fontSize:30, textAlign:"center", fontWeight:600, marginBottom:20}}>Remaining Items</Text>

                    <FlatList
                        data={splitCart}
                        renderItem={({ item, index }) => 
                            
                            <>
                            { !purchasedItems[index]?
                            <Pressable
                                key={index}
                                style={[styles.cartItem,styles.shadow,selectedItems[index]==true?{backgroundColor:SECONDARY_BG, elevation:0}:{}]}
                                onPress={() => toggleSelectItem(index)}
                            >
                                
                                <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 10}}>
                                    <Text style={{ fontSize: 20, color: BLACK, fontWeight: 600, marginRight: 20, flex:1}}>{item.name}</Text>
                                    <Text style={{ fontSize: 16, color: BLACK_50, fontWeight: 600}}>${item.price.toFixed(2)}</Text>
                                </View>

                                <Text style={{ fontSize: 16, color: BLACK_50, width: 200 }}>{item.rules}</Text>

                            </Pressable>:<></>}
                            </>
                        }
                    />
                </View>

                {/* right side */}
                <View style={{flex:1, justifyContent:"center"}}>
                    <View>
                        <Text style={styles.totalText}>${cost.toFixed(2)}</Text>
                        
                        {cost > 0 ?
                        <Pressable
                            style={[styles.proceedButton,{backgroundColor:PRIMARY, width:"50%", marginHorizontal:"auto", marginTop:20},styles.darkShadow]}
                            onPress={()=>{setPartialPayment(cost);setPageState(10)}}
                        >
                            <Text style={[styles.proceedButtonText, {color:ON_PRIMARY}]}>Proceed to Payemnt</Text>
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

const styles = StyleSheet.create({
    body: {
        flex: 1,
        backgroundColor: "white",
        padding: 30,
    },
    totalText:{
        fontSize:128,
        fontWeight:600,
        color:"rgb(75,75,100)",
        textAlign:"center"
    },
    proceedButton:{
        padding: 15,
        borderRadius: 18, 
    },
    proceedButtonText:{
        fontSize:20,
        fontWeight:600,
        textAlign:"center"

    },
    splitOptionButton:{
        flex:1,
        padding:8,
        borderRadius:18
    },
    splitOptionText:{
        textAlign:"center",
        fontSize:12,
        fontWeight:600,
        //opacity:.75,
    },

    priceSplitButton:{
        flex:1,
        padding:15,
        borderRadius:18,
        justifyContent:"center",
        marginHorizontal:5
    },
    priceSplitButtonText:{
        textAlign:"center",
        fontSize:16,
        fontWeight:600,
        color:"white"
    },
    priceSplitButtonSub:{
        textAlign:"center",
        fontSize:16,
        fontWeight:600,
        color:"white",
        opacity:.5
    },
    cartItem:{
        padding: 20,
        backgroundColor:"white",
        marginBottom:20,
        borderRadius:18,
        width:"70%",
        marginHorizontal:"auto",
        borderWidth:2,
        borderColor:"rgba(75,100,100,0.1)"
    },
    dropdownOverlay:{
        flex: 1,
		justifyContent: "center",
		alignItems: "center",
		backgroundColor: "rgba(0,0,0,0.3)",
    },
    shadow: {
        shadowColor: "rgba(75,75,100,.5)",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0,
        shadowRadius: 10,
        elevation: 10,
    },

    darkShadow: {
        shadowColor: "rgb(0,0,0)",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0,
        shadowRadius: 10,
        elevation: 10,
    },

});
