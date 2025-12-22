import React from "react";
import { View, Text, Pressable } from "react-native";
import {
	useSignIn,
	useSignOut,
	useGetUser,
} from "@zorgo/native/store/SessionStore";

const AccountSettingsPage = () => {
	const user = useGetUser();
	const signIn = useSignIn();
	const signOut = useSignOut();

	return (
		<View className="flex flex-col gap-8">
			<Text className="text-5xl font-bold text-fontColor">Account Settings</Text>
			{user ? (
				<View className="flex flex-col gap-4 py-4 justify-between">
					<Text className="text-fontColor text-3xl font-bold">
						Email: {user.email ?? "Logged in"}
					</Text>
					<Pressable className="p-4 bg-zirple-200 rounded-lg" onPress={signOut}>
						<Text className="text-white text-2xl font-bold">Sign Out</Text>
					</Pressable>
				</View>
			) : (
				<Pressable onPress={() => signIn()} className="p-4 bg-zirple-200 rounded-lg">
					<View>
						<Text className="text-white text-2xl font-bold">Sign In</Text>
					</View>
				</Pressable>
			)}
		</View>
	);
};

export default AccountSettingsPage;
