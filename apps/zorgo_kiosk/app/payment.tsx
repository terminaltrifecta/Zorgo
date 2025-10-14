import { Link , useRouter} from "expo-router";
import { Text, View, Pressable, TouchableOpacity, StyleSheet} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "./components/Image";
import { useEffect, useState } from "react";
import useStripeStore from "./store/stripeStore";
import useCartStore from "./store/cart";


export default function Payment() {
  const router = useRouter();
  const [paymentIntent, setPaymentIntent] = useState<string>("No payment intent yet!");

  const getOrderPaymentIntent = useStripeStore((state) => state.getOrderPaymentIntent);
  const stripeStatus = useStripeStore((state) => state.state);
  const connectedReader = useStripeStore((state) => state.connectedReader);
  const error = useStripeStore((state) => state.error);
  const order = useCartStore((state) => state.workingOrder);
  const total = useCartStore((state) => state.total);
  
  useEffect(() => {
    // creates payment intent and displays it
    getOrderPaymentIntent(order).then((paymentIntent) => {
      console.log("paymentIntent", paymentIntent);
      console.log("stripeStatus", stripeStatus);
      console.log("connectedReader", connectedReader);
      console.log("error", error);

      setPaymentIntent(paymentIntent);
    });
  }, []);
  return (
    <SafeAreaView className="flex-1 bg-white">

      <TouchableOpacity onPress={() => {router.dismissTo("/cart")}}>
          <View className="w-[60px] h-[60px] bg-fontColor rounded-[20px] justify-center items-center m-[10px]" style={styles.shadow}>
              <Image className="w-[30px] h-[30px]" source={require("./assets/images/back.png")}/>
          </View>
      </TouchableOpacity>
      
      <Pressable className="flex-1 justify-center items-center" onPress={() => router.push("/success")}>
        <Image className="w-[100px] h-[100px] mb-[50px]" source={require("./assets/images/tap-card.png")}/>
        <Text className="text-fontColor font-[600] text-[60px] text-center">{paymentIntent}</Text>
        <Text className="text-fontColor font-[600] text-[60px] text-center">${(total / 100).toFixed(2)}</Text>
        <Text className="text-fontColor font-[600] text-[40px] text-center">Tap, insert, or swipe</Text>
      </Pressable>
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