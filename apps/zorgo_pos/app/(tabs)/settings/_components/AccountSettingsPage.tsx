import React from "react";
import { View, Text, Pressable } from "react-native";
import { SessionStore, DeviceStore } from "@zorgo/native/store";
import BrandingStore from "@zorgo/universal/store/BrandingStore";

const AccountSettingsPage = () => {
	const primaryColor = BrandingStore((state) => state.branding?.primary_color);
	const primaryText = BrandingStore((state) => state.branding?.primary_text);
	const status = SessionStore((state) => state.status);
	const activation = DeviceStore((state) => state.activation);
	const device = DeviceStore((state) => state.device);
	const deviceStatus = DeviceStore((state) => state.status);

	const statusLabel =
		status === "ready"
			? "Authenticated"
			: activation?.status === "pending"
				? "Pending activation"
				: deviceStatus === "authenticated"
					? "Verified"
					: "Activation required";

	return (
		<View className="gap-8">
			<Text className="text-4xl font-bold text-white">Account Settings</Text>
			<View className="gap-3">
				<Text className="text-xl text-white opacity-75">Device auth status</Text>
				<Text className="text-2xl font-bold text-white">{statusLabel}</Text>
				{device ? (
					<Text className="text-lg text-white opacity-75">
						Device #{device.device_id} at location {device.location_id}
					</Text>
				) : null}
				{activation?.activationCode ? (
					<Text
						className="text-3xl font-bold"
						style={{ color: primaryText ?? "#fff", letterSpacing: 6 }}
					>
						{activation.activationCode}
					</Text>
				) : null}
				{activation?.expiresAt ? (
					<Text className="text-base text-white opacity-60">
						Expires {new Date(activation.expiresAt).toLocaleString()}
					</Text>
				) : null}
			</View>
			<View className="flex-row gap-4 flex-wrap">
				<Pressable
					onPress={() => void DeviceStore.getState().activate(true)}
					className="rounded-xl border-2 border-faintWhite w-[220px] p-3"
					style={{ backgroundColor: primaryColor ?? "#2B2B2B" }}
				>
					<Text className="text-xl font-bold text-center" style={{ color: primaryText ?? "#fff" }}>
						Re-activate device
					</Text>
				</Pressable>
			</View>
		</View>
	);
};

export default AccountSettingsPage;
