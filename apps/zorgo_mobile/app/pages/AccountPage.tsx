import { View, Text, Pressable, ActivityIndicator } from "react-native";
import { LogOut, UserCircle } from "lucide-react-native";
import SessionStore from "@zorgo/native/store/SessionStore";
import LocationStore from "@zorgo/universal/store/LocationStore";
import { useState } from "react";

export default function AccountPage() {
    const user = SessionStore((state) => state.user);
    const signOut = SessionStore((state) => state.signOut);
    const franchises = LocationStore((state) => state.franchises);
    const [signingOut, setSigningOut] = useState(false);

    const displayName =
        franchises[0]?.name ?? user?.email ?? "Signed in";

    const handleSignOut = async () => {
        setSigningOut(true);
        try {
            await signOut();
        } finally {
            setSigningOut(false);
        }
    };

    return (
        <View className="gap-6">
            <Text className="text-white text-4xl font-bold">
                Account Settings
            </Text>
            <View className="gap-2">
                <Text className="text-white opacity-50 text-xl">Account</Text>
                <View className="bg-lighterBg rounded-xl p-4 gap-4">
                    <View className="flex-row items-center gap-2">
                        <UserCircle
                            color="white"
                            strokeWidth={2}
                            width={25}
                            height={25}
                        />
                        <View className="flex-1 gap-1">
                            <Text className="text-white text-xl">
                                {displayName}
                            </Text>
                            {user?.email && franchises[0]?.name ? (
                                <Text className="text-white opacity-50 text-base">
                                    {user.email}
                                </Text>
                            ) : null}
                        </View>
                    </View>
                    <View className="h-[1px] bg-[rgba(255,255,255,0.1)] w-full" />
                    <Pressable
                        className="gap-2 flex-row items-center"
                        onPress={() => void handleSignOut()}
                        disabled={signingOut}
                        style={{ opacity: signingOut ? 0.7 : 1 }}
                    >
                        {signingOut ? (
                            <ActivityIndicator color="rgb(239,68,68)" />
                        ) : (
                            <LogOut
                                color="rgb(239,68,68)"
                                strokeWidth={2}
                                width={25}
                                height={25}
                            />
                        )}
                        <Text className="text-red-500 text-xl font-semibold">
                            Log Out
                        </Text>
                    </Pressable>
                </View>
            </View>
        </View>
    );
}
