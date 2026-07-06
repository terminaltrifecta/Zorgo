import { Text, View } from "react-native";

export default function ExamplePage() {
    return (
        <View
            className="flex-1 items-center justify-center bg-primaryBg"
            style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
        >
            <Text
                className="text-2xl text-white"
                style={{ fontSize: 24, color: "#fff" }}
            >
                Placeholder
            </Text>
        </View>
    );
}
