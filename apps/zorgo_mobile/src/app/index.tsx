import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function HomeScreen() {
  return (
    <SafeAreaView className="flex-1 bg-slate-950">
      <View className="flex-1 items-center justify-center px-6">
        <Text className="text-4xl font-bold text-white">Hello, World!</Text>
        <Text className="mt-3 text-center text-base text-slate-400">
          Styled with NativeWind
        </Text>
      </View>
    </SafeAreaView>
  );
}
