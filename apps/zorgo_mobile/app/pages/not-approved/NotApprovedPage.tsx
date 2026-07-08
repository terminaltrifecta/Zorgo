import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Hand } from "lucide-react-native";
import { AuthStore, type AuthState } from "@zorgo/universal/store/AuthStore";

import { markPreferAccountPickerOnNextSignIn } from "../../utils/mobileAuth";

export default function NotApprovedPage() {
    const loading = AuthStore((state: AuthState) => state.loading);
    const signOut = AuthStore((state: AuthState) => state.signOut);

    const handleSignOut = () => {
        markPreferAccountPickerOnNextSignIn();
        void signOut();
    };

    return (
        <View className="flex-1 bg-primaryBg p-8" style={{ flex: 1 }}>
            <View className="flex-1 justify-center items-center gap-4">
                <View className="flex-row gap-4">
                    <Hand size={40} color="white" />
                    <Text className="text-white text-3xl font-semibold">
                        Account Not Ready
                    </Text>
                </View>

                <Text className="text-white text-xl opacity-50 text-center">
                    It looks like your account hasn't been fully onboarded yet,
                    so we can't give you access to the app. Sign into
                    zorgotech.com on a computer to see your next steps.
                </Text>
            </View>
            <View>
                <Pressable
                    className="bg-white p-3 w-[60%] mx-auto rounded-full my-8"
                    disabled={loading}
                    onPress={handleSignOut}
                >
                    {loading ? (
                        <ActivityIndicator color="#32323C" />
                    ) : (
                        <Text className="text-primaryBg text-2xl font-semibold text-center">
                            Log out
                        </Text>
                    )}
                </Pressable>
            </View>
        </View>
    );
}
