import { View, Text } from "react-native";
import { theme } from "../../constants/theme";

export default function PageOne() {
    return (
        <View
            className="flex-1 items-center justify-center"
            style={{ flex: 1, justifyContent: "center", alignItems: "center" }}
        >
            <Text
                className="text-white text-2xl font-medium"
                style={{ color: theme.white }}
            >
                Coming Soon😈
            </Text>
        </View>
    );
}
