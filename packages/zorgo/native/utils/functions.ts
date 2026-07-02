import { PermissionsAndroid } from "react-native";
import PrinterStore from "../store/PrinterStore";
import SessionStore from "../store/SessionStore";
import MenuStore from "../../universal/store/MenuStore";
import OrderStore from "../../universal/store/OrderStore";
import LocationStore from "../../universal/store/LocationStore";

// request essential permissions to connect to hardware
export const requestPermissions = async (
	onSuccess: () => void
): Promise<void> => {
	try {
		const permissions = await PermissionsAndroid.requestMultiple([
			PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
			PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
			PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
			PermissionsAndroid.PERMISSIONS.BLUETOOTH_ADVERTISE,
		]);

		const allGranted = Object.values(permissions).every(
			(status) => status === PermissionsAndroid.RESULTS.GRANTED
		);

		if (!allGranted) {
			throw new Error("Permissions not granted");
		}

		onSuccess();
	} catch (error) {
		console.error("Permission request error:", error);
	}
};

// selectively choose which stores to instantiate
export const initStores = async (
	StartOrderStore?: boolean,
	StartPrinterStore?: boolean,
	StartSessionStore?: boolean,
	StartMenuStore?: boolean
) => {
	if (StartSessionStore === true) {
		SessionStore.getState().start();
	}
	if (StartMenuStore === true) {
		MenuStore.getState().start();
	}
	if (StartOrderStore === true) {
		const locationId = LocationStore.getState().selectedLocation?.location_id;
		if (locationId != null) {
			OrderStore.getState().start(locationId);
		}
	}
	if (StartPrinterStore === true) {
		PrinterStore.getState().initialize();
	}
};
