import { useEffect, useRef } from "react";
import {
	SessionStore,
	DeviceStore,
} from "@zorgo/native/store";
import { View, Text, PermissionsAndroid } from "react-native";
import { supabase } from "@zorgo/native/utils/supabase";
import { getHealthChecker } from "@zorgo/native/utils/checkHealth";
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
	start session store, start logStore
	*/
	useEffect(() => {
		if (!device) return;
		const { appSource, appVersion } = DeviceStore.getState();

		SessionStore.getState().start(device);

		LogStore.getState().setContext(
			{ deviceId: device.device_id, locationId: device.location_id, appSource: appSource!, appVersion },
			getHealthChecker(appSource!),
		);


		return () => LogStore.getState().stopHeartbeat();
	}, [device]);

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
		if (!franchiseId) return;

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

	useEffect(() => {
		if (deviceStatus === "unverified" && locationId) {
			DeviceStore.getState().registerDevice(locationId);
		}
	}, [deviceStatus, locationId]);

	return <View />
}

export default Mount;
