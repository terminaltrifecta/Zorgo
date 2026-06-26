import * as SecureStore from "expo-secure-store";
import { createDeviceAuthStorage } from "../../universal/utils/deviceAuthStorage";

export {
	generateDeviceSecret,
	sha256Hex,
	createActivationRequest,
	getActivationStatus,
	fetchDeviceToken,
	fetchRefreshDeviceToken,
	fetchDeviceCredentials,
	DEVICE_SECRET_KEY,
	PENDING_DEVICE_SECRET_KEY,
	DEVICE_ACTIVATION_KEY,
	type DeviceActivationStatus,
	type DeviceActivationState,
	type DeviceTokenResponse,
	type DeviceCredentialsResponse,
} from "../../universal/utils/authUtils";

export const storage = createDeviceAuthStorage({
	getItem: (key) => SecureStore.getItemAsync(key),
	setItem: (key, value) => SecureStore.setItemAsync(key, value),
	deleteItem: (key) => SecureStore.deleteItemAsync(key),
});

export const {
	getDeviceSecret,
	setDeviceSecret,
	deleteDeviceSecret,
	getPendingDeviceSecret,
	setPendingDeviceSecret,
	clearPendingDeviceSecret,
	promotePendingDeviceSecret,
	getStoredActivationState,
	setStoredActivationState,
	clearStoredActivationState,
} = storage;
