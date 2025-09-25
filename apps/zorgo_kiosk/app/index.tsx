import { Text, View } from "react-native";

export default function Index() {
  return (
    <View className="flex-1 bg-gray-100">
      <View className="flex-1 items-center justify-center bg-white p-4">
        <Text className="text-xl font-bold text-blue-500 mb-4">
          Welcome to Nativewind!
        </Text>
        <Text className="text-green-600 font-semibold">✅ NativeWind is working!</Text>
      </View>
    </View>
  );
}
