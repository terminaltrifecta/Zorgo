import { View, Text, Pressable, ActivityIndicator } from "react-native";
import { LogOut, UserCircle } from "lucide-react-native";
import SessionStore from "@zorgo/native/store/SessionStore";
import LocationStore from "@zorgo/universal/store/LocationStore";
import type { Franchise } from "@zorgo/universal/interfaces";
import { Dropdown } from "@/components/ui/Dropdown";
import { useMemo, useState } from "react";
import { usePageReady } from "@/components/PageNavigation";

export default function AccountPage() {
    const user = SessionStore((state) => state.user);
    const signOut = SessionStore((state) => state.signOut);
    const franchises = LocationStore((state) => state.franchises);
    const selectedFranchiseId = LocationStore((state) => state.franchiseId);
    const setFranchiseId = LocationStore((state) => state.setFranchiseId);
    const [signingOut, setSigningOut] = useState(false);

    usePageReady(false);

    const selectedFranchise = useMemo(
        () =>
            franchises.find(
                (franchise) => franchise.franchise_id === selectedFranchiseId,
            ),
        [franchises, selectedFranchiseId],
    );

    const displayName = user?.email ?? "Signed in";

    const handleSignOut = async () => {
        setSigningOut(true);
        try {
            await signOut();
        } finally {
            setSigningOut(false);
        }
    };

    return (
        <View className="gap-8">
            <View className="gap-2">
                <Text className="text-white text-4xl font-bold">Account</Text>
                <Text className="text-white text-lg opacity-75">
                    Manage your account settings and sign out.
                </Text>
            </View>
            <View className="h-[1px] bg-white/10 w-full" />
            <View className="gap-2">
                <Text className="text-xl font-medium text-white/60">
                    Account
                </Text>
                <View className="flex-row items-center justify-between gap-4">
                    <View className="flex-row items-center gap-2">
                        <UserCircle
                            color="white"
                            strokeWidth={2}
                            width={25}
                            height={25}
                        />

                        <Text className="text-white text-xl">
                            {displayName}
                        </Text>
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
                    </Pressable>
                </View>
            </View>

            <View className="gap-2">
                <Text className="text-xl font-medium text-white/60">
                    Franchise
                </Text>
                {franchises.length > 0 ? (
                    <Dropdown<Franchise>
                        selected={selectedFranchise}
                        setSelected={(franchise) =>
                            setFranchiseId(franchise.franchise_id)
                        }
                        isSelected={(option) =>
                            option.franchise_id === selectedFranchiseId
                        }
                        getLabel={(franchise) => franchise.name}
                        options={franchises}
                    />
                ) : (
                    <Text className="text-white/60 text-lg">
                        No franchises available.
                    </Text>
                )}
            </View>
        </View>
    );
}
