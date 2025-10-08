import { Link, useRouter } from "expo-router";
import { Image } from "./components/Image";
import { Text, View, Pressable, TouchableOpacity, TouchableHighlight, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import NumpadKey from "./components/NumpadKey";
import NumberInputBox from "./components/NumberInputBox";
import { useState } from "react";
import { setCustomerPhoneNumber, setCustomer } from "./store/slices/cart";
import { cartManager } from "./components/Mount"
import { Customer } from "./config/interfaces";



export default function Index() {

    const router = useRouter();
    const [numberInput, setNumberInput] = useState([-1, -1, -1, -1, -1, -1, -1, -1, -1, -1]);

    // upadte inputs on user pressing the numpad

    const saveNumber = async () => {

        const customer = await cartManager!.doesCustomerExist(parseInt(numberInput.join("")));

        if (customer) {
            setCustomer(customer);
            router.push("/menu")
        }
        else {
            setCustomerPhoneNumber(parseInt(numberInput.join("")));
            router.push("/name");
        }


    }

    const keyPress = (key: number) => {
        let index = -1;
        for (let i = 0; i < numberInput.length; i++) {
            if (numberInput[i] == -1) {
                index = i;
                break;
            }
        }

        if ((key != -1 && index == -1) || (key == -1 && index == 0)) return;
        if (key != -1) {
            let newInput = [...numberInput];
            newInput[index] = key;

            setNumberInput(newInput);
            console.log(newInput);

        }
        else {
            if (index == -1) index = numberInput.length;
            let newInput = [...numberInput];
            newInput[index - 1] = -1;
            setNumberInput(newInput);
        }
    }

    return (
        <SafeAreaView className="flex-1 bg-white">



            <TouchableOpacity onPress={() => {router.dismissTo("/")}}>
                <View className="w-[60px] h-[60px] bg-fontColor rounded-[20px] justify-center items-center m-[10px]" style={styles.shadow}>
                    <Image className="w-[30px] h-[30px]" source={require("./assets/images/back.png")}/>
                </View>
            </TouchableOpacity>

            <View className="flex-1 justify-evenly items-center">

                {/* Display number*/}
                <View className="items-center">
                    <Text className="font-[600] text-fontColor text-[30px] mb-[40px]">We'll text you once your order is ready.</Text>
                    <View className="flex-row">
                        <NumberInputBox number={numberInput[0]} />
                        <NumberInputBox number={numberInput[1]} />
                        <NumberInputBox number={numberInput[2]} />
                        <View className="mr-[10]"></View>
                        <NumberInputBox number={numberInput[3]} />
                        <NumberInputBox number={numberInput[4]} />
                        <NumberInputBox number={numberInput[5]} />
                        <View className="mr-[10]"></View>
                        <NumberInputBox number={numberInput[6]} />
                        <NumberInputBox number={numberInput[7]} />
                        <NumberInputBox number={numberInput[8]} />
                        <NumberInputBox number={numberInput[9]} />
                    </View>
                </View>

                {/* numpad */}
                <View>
                    <View className="flex-row">
                        <TouchableOpacity className="rounded-[30px] overflow-hidden bg-white m-[10px]" style={styles.shadow} onPress={() => keyPress(1)}><NumpadKey number={1} /></TouchableOpacity>
                        <TouchableOpacity className="rounded-[30px] overflow-hidden bg-white m-[10px]" style={styles.shadow} onPress={() => keyPress(2)}><NumpadKey number={2} /></TouchableOpacity>
                        <TouchableOpacity className="rounded-[30px] overflow-hidden bg-white m-[10px]" style={styles.shadow} onPress={() => keyPress(3)}><NumpadKey number={3} /></TouchableOpacity>
                    </View>

                    <View className="flex-row">
                        <TouchableOpacity className="rounded-[30px] overflow-hidden bg-white m-[10px]" style={styles.shadow} onPress={() => keyPress(4)}><NumpadKey number={4} /></TouchableOpacity>
                        <TouchableOpacity className="rounded-[30px] overflow-hidden bg-white m-[10px]" style={styles.shadow} onPress={() => keyPress(5)}><NumpadKey number={5} /></TouchableOpacity>
                        <TouchableOpacity className="rounded-[30px] overflow-hidden bg-white m-[10px]" style={styles.shadow} onPress={() => keyPress(6)}><NumpadKey number={6} /></TouchableOpacity>
                    </View>

                    <View className="flex-row">
                        <TouchableOpacity className="rounded-[30px] overflow-hidden bg-white m-[10px]" style={styles.shadow} onPress={() => keyPress(7)}><NumpadKey number={7} /></TouchableOpacity>
                        <TouchableOpacity className="rounded-[30px] overflow-hidden bg-white m-[10px]" style={styles.shadow} onPress={() => keyPress(8)}><NumpadKey number={8} /></TouchableOpacity>
                        <TouchableOpacity className="rounded-[30px] overflow-hidden bg-white m-[10px]" style={styles.shadow} onPress={() => keyPress(9)}><NumpadKey number={9} /></TouchableOpacity>
                    </View>

                    <View className="flex-row">
                        <TouchableOpacity className="rounded-[30px] overflow-hidden bg-white m-[10px]" style={styles.shadow} onPress={() => keyPress(-1)}><NumpadKey number={-1} /></TouchableOpacity>
                        <TouchableOpacity className="rounded-[30px] overflow-hidden bg-white m-[10px]" style={styles.shadow} onPress={() => keyPress(0)}><NumpadKey number={0} /></TouchableOpacity>
                        <TouchableOpacity onPress={numberInput[9] != -1 ? () => saveNumber() : () => { return }} className="rounded-[30px] overflow-hidden bg-white m-[10px]" style={styles.shadow}><NumpadKey number={numberInput[9] != -1 ? 11 : 10} /></TouchableOpacity>
                    </View>
                </View>

            </View>
        </SafeAreaView>

    );
}

const styles = StyleSheet.create({
    shadow: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 10,
        elevation: 10
    }
})