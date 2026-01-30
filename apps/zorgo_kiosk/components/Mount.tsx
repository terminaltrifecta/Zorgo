import { useEffect, useRef } from "react"
import { SessionStore, DeviceStore } from "@zorgo/native/store"
import { supabase } from "@zorgo/native/utils/supabase";
import MenuStore from "@zorgo/universal/store/MenuStore";
import { BrandingStore, CartStore, LocationStore, useLocationStore } from "@zorgo/universal/store";
import LogStore from "@zorgo/universal/store/LogStore";
import { View } from "react-native";

export function Mount(){

	const franchiseId = useLocationStore((state) => state.franchiseId);
	const locationId = useLocationStore((state) => state.selectedLocation?.location_id);
	const user = SessionStore((state) => state.user);
	const device = DeviceStore((state) => state.device);
	const appSource = DeviceStore((state) => state.appSource);
	const appVersion = DeviceStore((state) => state.appVersion);

	// these start right away so user can select a location
	useEffect(() => {
		LocationStore.getState().setSupabaseClient(supabase);
		SessionStore.getState().start();
		DeviceStore.getState().initialize("kiosk");
	}, []);

	useEffect(() => {
		if (!device || !appSource) {
			return;
		}
		LogStore.getState().setContext({
			deviceId: device.id,
			franchiseId: device.franchise_id,
			appSource,
			appVersion,
		});
	}, [device, appSource, appVersion]);

	useEffect(() => {
		const deviceId = device?.id ?? null;
		const rest = (supabase as any)?.rest;

		if (!rest?.headers) {
			return;
		}

		if (deviceId) {
			rest.headers["x-zorgo-device-id"] = deviceId;
		} else {
			delete rest.headers["x-zorgo-device-id"];
		}
	}, [device]);

	useEffect(() => {
		const globalObj = globalThis as any;
		const errorUtils = globalObj?.ErrorUtils;

		if (!errorUtils?.setGlobalHandler) {
			return;
		}

		const defaultHandler = errorUtils.getGlobalHandler?.();
		errorUtils.setGlobalHandler((error: Error, isFatal?: boolean) => {
			LogStore.getState().reportError(error, !!isFatal);

			defaultHandler?.(error, isFatal);
		});

		return () => {
			if (defaultHandler) {
				errorUtils.setGlobalHandler(defaultHandler);
			}
		};
	}, []);

	// get locations + franchises once logged in
	useEffect(() => {
		if (user) {
			LocationStore.getState().initialize(user);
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