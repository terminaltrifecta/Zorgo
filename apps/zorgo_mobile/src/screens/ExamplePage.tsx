import { Text, View } from 'react-native';

import { colors } from '@/constants/colors';

export default function ExamplePage() {
  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.primaryBg,
      }}>
      <Text style={{ color: colors.foreground, fontSize: 24 }}>Hello, World!</Text>
    </View>
  );
}
