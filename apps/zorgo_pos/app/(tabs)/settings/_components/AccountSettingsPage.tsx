import React from "react";
import { View, Text, Pressable, StyleSheet, ScrollView } from "react-native";
import { Href, Link } from "expo-router";
import {
    useSignIn,
    useSignOut,
    useGetUser,
} from "@zorgo/native/store/SessionStore";
import { twMerge } from "tailwind-merge";
import { GoogleCircleSolid } from "iconoir-react-native";

const AccountSettingsPage = () => {
    const user = useGetUser();
    const signIn = useSignIn();
    const signOut = useSignOut();

    return (
        <View className="gap-8">
            <Text className="text-4xl font-bold text-white">
                Account Settings
            </Text>
            {user ? (
                <View>
                    <Text className="text-xl mb-2 text-white opacity-75">
                        Email: {user.email ?? "Logged in"}
                    </Text>
                    <Pressable
                        onPress={() => signOut()}
                        className={
                            "bg-primary rounded-xl border-2 border-faintWhite flex-row items-center justify-center gap-2 w-[150px] p-3"
                        }
                        style={{ elevation: 10 }}
                    >
                        <GoogleCircleSolid
                            color={"white"}
                            strokeWidth={2}
                            width={24}
                            height={24}
                        />
                        <Text className="text-white text-xl font-bold text-center">
                            Sign Out
                        </Text>
                    </Pressable>
                </View>
            ) : (
                <View>
                    <Text className="text-xl mb-2 text-white opacity-75">
                        Sign in with Google to begin using the POS.
                    </Text>
                    <Pressable
                        onPress={() => signIn()}
                        className="bg-primary rounded-xl border-2 border-faintWhite flex-row items-center justify-center gap-2 w-[150px] p-3"
                    >
                        <GoogleCircleSolid
                            color={"white"}
                            strokeWidth={2}
                            width={24}
                            height={24}
                        />
                        <Text className="text-white text-xl font-bold text-center">
                            Sign In
                        </Text>
                    </Pressable>
                </View>
            )}
        </View>
    );
};

export default AccountSettingsPage;
