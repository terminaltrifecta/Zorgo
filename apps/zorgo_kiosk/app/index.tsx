import { Link , useRouter} from "expo-router";
import { SafeAreaView, Text, View, Pressable} from "react-native";
import { Image } from "./components/Image";




export default function Index() {
  const router = useRouter();
  return (
    <SafeAreaView className="flex-1 bg-white">
      <Pressable className="flex-1 justify-center items-center" onPress={() => router.push("/phone")}>
        <Image className="w-[100px] h-[100px] mb-[50px]" source={require("./assets/images/tap.png")}/>
        <Text className="text-fontColor font-[600] text-[40px] text-center">Tap <Text className="text-zorgoPurple">anywhere</Text> to {"\n"} begin your order.</Text>
      </Pressable>
    </SafeAreaView>
    
  );
}
