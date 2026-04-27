import React from "react";
import { View, Text, Pressable } from "react-native";
import { SessionStore, DeviceStore } from "@zorgo/native/store";

const AccountSettingsPage = () => {
	const user = SessionStore((state) => state.user);
	const signOut = SessionStore((state) => state.signOut);
	const activation = DeviceStore((state) => state.activation);
	const device = DeviceStore((state) => state.device);
	const deviceStatus = DeviceStore((state) => state.status);

	const statusLabel = user
		? "Authenticated"
		: activation?.status === "pending"
			? "Pending activation"
			: deviceStatus === "verified"
				? "Registered, waiting on sign-in"
				: "Activation required";

	return (
		<>
			<Text className="text-5xl font-bold text-fontColor mb-4">Account Settings</Text>
			<View className="flex flex-col gap-4 py-4 justify-between">
				<Text className="text-fontColor text-3xl font-bold">{statusLabel}</Text>
				{device ? (
					<Text className="text-fontColor text-2xl">
						Device #{device.device_id} at location {device.location_id}
					</Text>
				) : null}
				{user?.email ? (
					<Text className="text-fontColor text-2xl">
						Email: {user.email}
					</Text>
				) : null}
				{activation?.activationCode ? (
					<Text
						className="text-fontColor text-4xl font-bold"
						style={{ letterSpacing: 6 }}
					>
						{activation.activationCode}
					</Text>
				) : null}
				{activation?.expiresAt ? (
					<Text className="text-fontColor text-xl opacity-70">
						Expires {new Date(activation.expiresAt).toLocaleString()}
					</Text>
				) : null}
				{user ? (
					<Pressable className="p-4 bg-primary rounded-lg" onPress={() => void signOut()}>
						<Text className="text-white text-2xl font-bold">Sign Out</Text>
					</Pressable>
				) : null}
				<Pressable
					className="p-4 bg-zirple-200 rounded-lg"
					onPress={() => void DeviceStore.getState().startActivation(true)}
				>
					<View>
						<Text className="text-white text-2xl font-bold">Re-activate device</Text>
					</View>
				</Pressable>
			</View>
		</>
	);
};

export default AccountSettingsPage;
