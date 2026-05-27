import { useState } from "react";
import { View, Text, Pressable, ActivityIndicator } from "react-native";
import SessionStore from "@zorgo/native/store/SessionStore";
import { theme } from "../../constants/theme";

export default function PermissionPage() {
    const [signingOut, setSigningOut] = useState(false);
    const signOut = SessionStore((state) => state.signOut);

    const handleSignOut = async () => {
        setSigningOut(true);
        try {
            await signOut();
        } finally {
            setSigningOut(false);
        }
    };

    return (
        <View className="flex-1 items-center justify-center gap-4">
            <Text className="text-white text-2xl font-medium">
                Permission Denied🔒
            </Text>
            <Text className="text-white text-lg text-center opacity-50">
                It looks like your account has not been granted access to this
                app. Visit <Text className="font-bold">zorgotech.com</Text> on a
                computer to see next steps.
            </Text>
            <Pressable
                className="bg-white rounded-full px-4 py-2 min-w-[180px] items-center mt-2"
                onPress={() => void handleSignOut()}
                disabled={signingOut}
                style={{
                    opacity: signingOut ? 0.7 : 1,
                    backgroundColor: theme.white,
                }}
            >
                {signingOut ? (
                    <ActivityIndicator color={theme.primaryBg} />
                ) : (
                    <Text
                        className="text-primaryBg font-semibold text-base"
                        style={{ color: theme.primaryBg }}
                    >
                        Sign out
                    </Text>
                )}
            </Pressable>
        </View>
    );
}
