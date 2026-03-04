import { useEffect } from "react";
import SessionStore from "@zorgo/native/store/SessionStore";
import DeviceStore from "@zorgo/native/store/DeviceStore";
import { supabase } from "@zorgo/native/utils/supabase";
import { getHealthChecker } from "@zorgo/native/utils/checkHealth";
import MenuStore from "@zorgo/universal/store/MenuStore";
import { BrandingStore, CartStore, LocationStore, LogStore, useLocationStore } from "@zorgo/universal/store";
import { View } from "react-native";

export function Mount() {
	const franchiseId = useLocationStore((state) => state.franchiseId);
	const locationId = useLocationStore((state) => state.selectedLocation?.location_id);
	const user = SessionStore((state) => state.user);
	const device = DeviceStore((state) => state.device);

	// init on first render
	useEffect(() => {
		LocationStore.getState().setSupabaseClient(supabase);
		LogStore.getState().setSupabaseClient(supabase);
		SessionStore.getState().start();
		DeviceStore.getState().initialize("kiosk");
	}, []);

	// set LogStore context + start heartbeat once device is verified
	useEffect(() => {
		if (!device) return;

		const { appSource, appVersion } = DeviceStore.getState();

		LogStore.getState().setContext(
			{ deviceId: device.device_id, locationId: device.location_id, appSource: appSource!, appVersion },
			getHealthChecker(appSource!),
		);

		return () => LogStore.getState().stopHeartbeat();
	}, [device]);

	// get locations + franchises once logged in
	useEffect(() => {
		if (user) {
			LocationStore.getState().initialize(user);
		}
	}, [user]);

	// menu store locked behind selected franchise id
	useEffect(() => {
		if (!franchiseId) return;

		MenuStore.getState().setFranchiseId(franchiseId);
		MenuStore.getState().start();
		BrandingStore.getState().initialize();
	}, [franchiseId]);

	useEffect(() => {
		if (locationId) {
			CartStore.getState().setLocationId(locationId);
		}
	}, [locationId]);

	return <View />;
}

export default Mount;
