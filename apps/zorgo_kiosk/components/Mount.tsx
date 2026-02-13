import { useEffect, useRef } from "react"
import { SessionStore, DeviceStore } from "@zorgo/native/store"
import { supabase } from "@zorgo/native/utils/supabase";
import MenuStore from "@zorgo/universal/store/MenuStore";
import { BrandingStore, CartStore, LocationStore, LogStore, useLocationStore } from "@zorgo/universal/store";
import { View } from "react-native";

export function Mount(){

    const franchiseId = useLocationStore((state) => state.franchiseId);
	const locationId = useLocationStore((state) => state.selectedLocation?.location_id);
	const user = SessionStore((state) => state.user);
	const device = DeviceStore((state) => state.device);

	// these start right away so user can select a location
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

		LogStore.getState().setContext({
			deviceId: device.device_id,
			locationId: device.location_id,
			appSource: appSource!,
			appVersion,
		});
		LogStore.getState().startHeartbeat();

		if (device.location_id && !LocationStore.getState().selectedLocation) {
			const loc = LocationStore.getState().locations.find(
				(l: any) => l.location_id === device.location_id,
			);
			if (loc) LocationStore.getState().setSelectedLocation(loc);
		}

		return () => LogStore.getState().stopHeartbeat();
	}, [device]);

	// get locations + franchises once logged in
	useEffect(() => {
		if (user) {
			LocationStore.getState().initialize({user});
		}
	}, [user]);

	// menu store locked behind selected franchise id
	useEffect(() => {
		if (!franchiseId) {
			return;
		}
		
        MenuStore.getState().setFranchiseId(franchiseId);
		MenuStore.getState().start();
        BrandingStore.getState().initialize();
        
	}, [franchiseId]);

	useEffect(() => {
		if (locationId) {
			CartStore.getState().setLocationId(locationId);
		}
	}, [locationId]);

	return <View/>;
}


export default Mount;