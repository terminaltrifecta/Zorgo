import { View, Text, Pressable, ActivityIndicator } from "react-native";
import { LogOut, UserCircle, Check } from "lucide-react-native";
import SessionStore from "@zorgo/native/store/SessionStore";
import LocationStore from "@zorgo/universal/store/LocationStore";
import { useState } from "react";

export default function AccountPage() {
    const user = SessionStore((state) => state.user);
    const signOut = SessionStore((state) => state.signOut);
    const franchises = LocationStore((state) => state.franchises);
    const selectedFranchiseId = LocationStore((state) => state.franchiseId);
    const setFranchiseId = LocationStore((state) => state.setFranchiseId);
    const [signingOut, setSigningOut] = useState(false);

    const displayName = user?.email ?? "Signed in";

    const handleSignOut = async () => {
        setSigningOut(true);
        try {
            await signOut();
        } finally {
            setSigningOut(false);
        }
    };

    // each section of the page
    const sections = [
        {
            // signing out
            name: "Account",
            content: (
                <>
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
                        </View>
                    </View>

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
                </>
            ),
        },

        // selecting a franchise
        {
            name: "Franchise",
            content: (
                <>
                    {franchises.map((franchise, index) => {
                        const isSelected =
                            selectedFranchiseId === franchise.franchise_id;

                        return (
                            <>
                                <Pressable
                                    onPress={() =>
                                        setFranchiseId(franchise.franchise_id)
                                    }
                                    style={{ opacity: isSelected ? 1 : 0.5 }}
                                    key={franchise.franchise_id}
                                    className="flex-row items-center gap-2 mb-2"
                                >
                                    <Text className="text-white text-xl">
                                        {franchise.name}
                                    </Text>
                                    {isSelected && (
                                        <Check
                                            color="white"
                                            strokeWidth={2}
                                            width={25}
                                            height={25}
                                        />
                                    )}
                                </Pressable>
                            </>
                        );
                    })}
                </>
            ),
        },
    ];

    return (
        <View className="gap-10">
            {sections.map((section) => (
                <View className="gap-2" key={section.name}>
                    <Text className="text-white opacity-50 text-xl">
                        {section.name}
                    </Text>
                    <View className="bg-lighterBg rounded-xl p-4 px-6 gap-4">
                        {section.content}
                    </View>
                </View>
            ))}
        </View>
    );
}
