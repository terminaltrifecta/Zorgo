import React from "react";
import { View, Text, Pressable, StyleSheet, ScrollView } from "react-native";
import { Href, Link } from "expo-router";
import {

    SessionStore,
} from "@zorgo/native/store";
import { twMerge } from "tailwind-merge";
import { GoogleCircleSolid } from "iconoir-react-native";
import BrandingStore from "@zorgo/universal/store/BrandingStore";

const AccountSettingsPage = () => {
    const primaryColor = BrandingStore(
        (state) => state.branding?.primary_color,
    );
    const primaryText = BrandingStore((state) => state.branding?.primary_text);
    const user = SessionStore((state) => state.user);
    const signIn = SessionStore((state) => state.signIn);
    const signOut = SessionStore((state) => state.signOut);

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
                        className="rounded-xl border-2 border-faintWhite flex-row items-center justify-center gap-2 w-[150px] p-3"
                        style={{ elevation: 10, backgroundColor: primaryColor }}
                    >
                        <GoogleCircleSolid
                            color={primaryText}
                            strokeWidth={2}
                            width={24}
                            height={24}
                        />
                        <Text
                            className="text-xl font-bold text-center"
                            style={{ color: primaryText }}
                        >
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
                        onPress={() => void signIn()}
                        className="rounded-xl border-2 border-faintWhite flex-row items-center justify-center gap-2 w-[150px] p-3"
                        style={{ backgroundColor: primaryColor }}
                    >
                        <GoogleCircleSolid
                            color={primaryText}
                            strokeWidth={2}
                            width={24}
                            height={24}
                        />
                        <Text
                            className="text-xl font-bold text-center"
                            style={{ color: primaryText }}
                        >
                            Sign In
                        </Text>
                    </Pressable>
                </View>
            )}
        </View>
    );
};

export default AccountSettingsPage;
