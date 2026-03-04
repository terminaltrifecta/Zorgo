import { useEffect, useRef } from "react";
import { View, Text, PermissionsAndroid, Platform } from "react-native";
import { SessionStore, DeviceStore, StripeStore } from "@zorgo/native/store";
import { supabase } from "@zorgo/native/utils/supabase";
import MenuStore from "@zorgo/universal/store/MenuStore";

import {
	BrandingStore,
	CartStore,
	LocationStore,
	LogStore,
	ReceiptStore,
} from "@zorgo/universal/store";

export function Mount() {
	const user = SessionStore((state) => state.user) || undefined;
	const sessionId = SessionStore((state) => state.sessionId);
	const deviceStatus = DeviceStore((state) => state.status);
	const device = DeviceStore((state) => state.device) || undefined;

	const franchiseId = LocationStore((state) => state.franchiseId); // based off locationStore
	const locationId = LocationStore(
		(state) => state.selectedLocation?.location_id,
	);



	/*
	non-conditionals:
	start session store, start logStore
	*/
	useEffect(() => {
		LocationStore.getState().setSupabaseClient(supabase);
		LogStore.getState().setSupabaseClient(supabase);
		DeviceStore.getState().initialize("kiosk");
		SessionStore.setState({ timeInitialized: new Date() });
		SessionStore.getState().authStateChangeHandler();

		const requestPermissions = async () => {
			try {
				const permissions = await PermissionsAndroid.requestMultiple([
					PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
					PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
					PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
					PermissionsAndroid.PERMISSIONS.BLUETOOTH_ADVERTISE,
				]);

				const allGranted = Object.values(permissions).every(
					(status) => status === PermissionsAndroid.RESULTS.GRANTED,
				);

				if (!allGranted) {
					console.warn("Not all Bluetooth permissions granted:", permissions);
				}

			} catch (error) {
				console.error("Permission request error:", error);
			}
		};

		requestPermissions();
	}, []);

	/*
	conditionals based on having a device object:
	start session store, set interaction metadata/signature, start heartbeat
	*/
	useEffect(() => {
		if (!device) return;
		SessionStore.getState().start(device);
	}, [device]);

	useEffect(() => {
		if (!device || deviceStatus !== "verified") return;
		LogStore.getState().setMetadata({
			app_version: DeviceStore.getState().appVersion,
			device_model: device.device_name || undefined,
			os: Platform.OS,
		});
	}, [device, deviceStatus]);

	useEffect(() => {
		if (!device) return;
		LogStore.getState().setSignature({
			project_id: "kiosk",
			device_id: String(device.device_id),
			session_id: sessionId,
		});
	}, [device, sessionId]);

	useEffect(() => {
		if (!device) return;

		const healthCheck = (): { healthy: boolean; error?: string } => {
			if (StripeStore.getState().connectedReader == null)
				return { healthy: false, error: "Reader not connected" };
			else if (!SessionStore.getState().user) {
				return { healthy: false, error: "User not logged in" };
			} else if (!MenuStore.getState().items) {
				return { healthy: false, error: "No menu" };
			} else if (!LocationStore.getState().selectedLocation)
				return { healthy: false, error: "No location" };

			return { healthy: true };
		};

		LogStore.getState().startHeartbeat(healthCheck);
		return () => LogStore.getState().stopHeartbeat();
	}, [device, locationId]);

	/*
	conditionals based on having a VALID device object:
	initialize locationStore
	*/
	useEffect(() => {
		LocationStore.getState().initialize({
			device: deviceStatus === "verified" ? device : undefined, // only pass device if it is verified
			user: device ? undefined : user, // only pass user if device is not verified
		});
	}, [device, deviceStatus, user]);

	/*
	conditionals based on having a based on having a franchiseId:
	initialize MenuStore, OrderStore, BrandingStore, ReceiptStore
	*/
	useEffect(() => {
		if (!franchiseId) {
			return;
		}

		MenuStore.getState().setFranchiseId(franchiseId);
		MenuStore.getState().start();
		BrandingStore.getState().initialize();
		ReceiptStore.getState().setSupabaseClient(supabase);
		ReceiptStore.getState().initialize().catch(console.error);
	}, [franchiseId]);

	/*
	conditionals based on having a based on having a locationId:
	re-start orderstore if locationId changes to get fresh order data
	change locationId in cartStore to ensure carts are sent to the right location
	*/
	useEffect(() => {
		if (locationId) {
			CartStore.getState().setLocationId(locationId);
		}
	}, [locationId]);

	return <View />;
}

export default Mount;
