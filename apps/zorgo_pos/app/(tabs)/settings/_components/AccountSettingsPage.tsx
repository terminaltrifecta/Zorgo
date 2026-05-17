import React, { useState } from "react";
import { View, Text, Pressable } from "react-native";
import { SessionStore, DeviceStore } from "@zorgo/native/store";
import BrandingStore from "@zorgo/universal/store/BrandingStore";
import { trackPosTelemetry } from "@zorgo/universal/utils/trackPosTelemetry";

const AccountSettingsPage = () => {
	const primaryColor = BrandingStore((state) => state.branding?.primary_color);
	const primaryText = BrandingStore((state) => state.branding?.primary_text);
	const user = SessionStore((state) => state.user);
	const signOut = SessionStore((state) => state.signOut);
	const activation = DeviceStore((state) => state.activation);
	const device = DeviceStore((state) => state.device);
	const deviceStatus = DeviceStore((state) => state.status);

	const [reauthPending, setReauthPending] = useState(false);

	async function forceReauth() {
		console.log("forceReauth");
		if (reauthPending) return;
		setReauthPending(true);
		try {
			await SessionStore.getState().clearLocalAuthState();
			const currentDevice = DeviceStore.getState().device || undefined;
			if (currentDevice) {
				await SessionStore.getState().authenticateDevice(currentDevice);
				trackPosTelemetry("auth", "force_reauth_success", undefined, {
					device_id: currentDevice.device_id,
				});
			}
		} catch (err) {
			trackPosTelemetry(
				"auth",
				"force_reauth_failed",
				err instanceof Error ? err.message : String(err),
			);
		} finally {
			setReauthPending(false);
		}
	};

	const statusLabel = user
		? "Authenticated"
		: activation?.status === "pending"
			? "Pending activation"
			: deviceStatus === "verified"
				? "Registered, waiting on sign-in"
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
				{user?.email ? (
					<Text className="text-lg text-white opacity-75">{user.email}</Text>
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
				{user ? (
					<Pressable
						onPress={() => void signOut()}
						className="rounded-xl border-2 border-faintWhite w-[180px] p-3"
						style={{ backgroundColor: primaryColor ?? "#2B2B2B" }}
					>
						<Text className="text-xl font-bold text-center" style={{ color: primaryText ?? "#fff" }}>
							Sign Out
						</Text>
					</Pressable>
				) : null}
				<Pressable
					onPress={async () => await forceReauth()}
					disabled={reauthPending}
					className="rounded-xl border-2 border-faintWhite w-[200px] p-3"
					style={{ backgroundColor: primaryColor ?? "#2B2B2B", opacity: reauthPending ? 0.5 : 1 }}
				>
					<Text className="text-xl font-bold text-center" style={{ color: primaryText ?? "#fff" }}>
						{reauthPending ? "Reconnecting…" : "Force Re-auth"}
					</Text>
				</Pressable>
				<Pressable
					onPress={() => void DeviceStore.getState().startActivation(true)}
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
