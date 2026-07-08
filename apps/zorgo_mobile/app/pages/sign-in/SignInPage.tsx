import { ActivityIndicator, Pressable, Text, View, Image } from "react-native";
import { AuthStore, type AuthState } from "@zorgo/universal/store/AuthStore";

import { zorgoLogoWhite } from "../../../constants/images";
import { signInWithGoogleMobile } from "../../utils/mobileAuth";

export default function SignInPage() {
    const loading = AuthStore((state: AuthState) => state.loading);

    return (
        <View className="flex-1 bg-primaryBg p-8" style={{ flex: 1 }}>
            <View className="flex-1 justify-center items-center">
                <View className="flex-row items-center gap-4">
                    <Image
                        source={zorgoLogoWhite}
                        style={{ width: 35, height: 35 }}
                        resizeMode="contain"
                        accessibilityLabel="Zorgo logo"
                    />
                    <Text className="text-white text-4xl font-bold pb-2">
                        zorgo
                    </Text>
                </View>
            </View>
            <View>
                <Pressable
                    className="bg-white p-3 w-[60%] mx-auto rounded-full"
                    disabled={loading}
                    onPress={() => signInWithGoogleMobile()}
                >
                    {loading ? (
                        <ActivityIndicator color="#32323C" />
                    ) : (
                        <Text className="text-primaryBg text-2xl font-semibold text-center">
                            Sign in
                        </Text>
                    )}
                </Pressable>
                <Text className="text-white text-lg opacity-50 my-8">
                    Not a Zorgo Client yet? Visit zorgotech.com on a computer
                    and get approval.
                </Text>
            </View>
        </View>
    );
}
