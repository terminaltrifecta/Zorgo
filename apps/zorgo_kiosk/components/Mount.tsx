import { useEffect, useRef } from "react"
import { SessionStore, DeviceStore } from "@zorgo/native/store"
import { supabase } from "@zorgo/native/utils/supabase";
import MenuStore from "@zorgo/universal/store/MenuStore";
import { BrandingStore, CartStore, LocationStore, useLocationStore } from "@zorgo/universal/store";
import LogStore from "@zorgo/universal/store/LogStore";
import { useHeartbeat } from "@zorgo/universal/utils";
import { View } from "react-native";

export function Mount(){

	const franchiseId = useLocationStore((state) => state.franchiseId);
	const locationId = useLocationStore((state) => state.selectedLocation?.location_id);
	const user = SessionStore((state) => state.user);
	const device = DeviceStore((state) => state.device);
	const appSource = DeviceStore((state) => state.appSource);
	const appVersion = DeviceStore((state) => state.appVersion);
	const deviceId = device?.device_id ?? null;
	const deviceLocationId = device?.location_id ?? null;

	useHeartbeat(deviceId, deviceLocationId);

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
			deviceId: device.device_id,
			locationId: device.location_id,
			appSource,
			appVersion,
		});
	}, [device, appSource, appVersion]);

	useEffect(() => {
		if (deviceLocationId && !locationId) {
			LocationStore.getState().setSelectedLocationById(deviceLocationId);
		}
	}, [deviceLocationId, locationId]);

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

	useEffect(() => {
		const originalLog = console.log;
		const originalWarn = console.warn;
		const originalError = console.error;
		const criticalPatterns = [
			/\bSessionStore\b/i,
			/\bAuthStore\b/i,
			/\bOrderStore\b/i,
			/\bStripe\b/i,
			/\bpayment\b/i,
			/\breader\b/i,
			/\border\b/i,
		];

		const toText = (value: unknown) => {
			if (value instanceof Error) {
				return `${value.name}: ${value.message}`;
			}
			if (typeof value === "string") {
				return value;
			}
			try {
				return JSON.stringify(value);
			} catch {
				return String(value);
			}
		};

		const isCriticalError = (args: unknown[]) => {
			const message = args.map(toText).join(" ");
			return criticalPatterns.some((pattern) => pattern.test(message));
		};

		console.log = (...args: any[]) => {
			LogStore.getState().info(args.map(String).join(" "));
			originalLog(...args);
		};

		console.warn = (...args: any[]) => {
			LogStore.getState().warn(args.map(String).join(" "));
			originalWarn(...args);
		};

		console.error = (...args: any[]) => {
			if (isCriticalError(args)) {
				LogStore.getState().error(args.map(String).join(" "));
			}
			originalError(...args);
		};

		return () => {
			console.log = originalLog;
			console.warn = originalWarn;
			console.error = originalError;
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