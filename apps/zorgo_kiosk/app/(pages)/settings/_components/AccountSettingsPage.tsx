import React from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import {
	useSignIn,
	useSignOut,
	useGetUser,
} from "@zorgo/native/store/SessionStore";
import { SessionStore } from "@zorgo/native/store";

const AccountSettingsPage = () => {
	const user = SessionStore((state) => state.user);
	const signIn = useSignIn();
	const signOut = useSignOut();

	return (
		<>
			<Text className="text-5xl font-bold text-fontColor mb-4">Account Settings</Text>
			{user ? (
				<View className="flex flex-col gap-4 py-4 justify-between">
					<Text className="text-fontColor text-3xl font-bold">
						Email: {user.email ?? "Logged in"}
					</Text>
					<Pressable className="p-4 bg-primary rounded-lg" onPress={signOut}>
						<Text className="text-white text-2xl font-bold">Sign Out</Text>
					</Pressable>
				</View>
			) : (
				<Pressable className="p-4 bg-zirple-200 rounded-lg" onPress={() => signIn()}>
					<View>
						<Text className="text-white text-2xl font-bold">Sign In</Text>
					</View>
				</Pressable>
			)}
		</>
	);
};

export default AccountSettingsPage;
