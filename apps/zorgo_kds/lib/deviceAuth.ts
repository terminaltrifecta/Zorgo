// KDS-side storage for the universal device-pairing protocol.
// localStorage backs the SecureStore-style helpers POS uses; same keys, same shape.
//
// getOrCreateAndroidId -> persistent UUID stored once on first boot, used as the
// device's stable identifier (server's `devices.android_id` column).

import {
	DEVICE_SECRET_KEY,
	PENDING_DEVICE_SECRET_KEY,
	DEVICE_ACTIVATION_KEY,
	type DeviceActivationState,
} from "@zorgo/universal/utils/deviceAuth";

export {
	createActivationRequest,
	getActivationStatus,
	fetchDeviceCredentials,
	generateDeviceSecret,
	sha256Hex,
	type DeviceActivationState,
	type DeviceActivationStatus,
	type DeviceCredentialsResponse,
} from "@zorgo/universal/utils/deviceAuth";

const DEVICE_UUID_KEY = "zorgo.kds.device_uuid";

const ls = (): Storage | null =>
	typeof window !== "undefined" ? window.localStorage : null;

export function getOrCreateAndroidId(): string {
	const store = ls();
	if (!store) return "";
	const existing = store.getItem(DEVICE_UUID_KEY);
	if (existing) return existing;
	const id =
		typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
			? crypto.randomUUID()
			: `kds_${Date.now()}_${Math.random().toString(36).slice(2)}`;
	store.setItem(DEVICE_UUID_KEY, id);
	return id;
}

export const getDeviceSecret = async (): Promise<string | null> =>
	ls()?.getItem(DEVICE_SECRET_KEY) ?? null;
export const setDeviceSecret = async (secret: string): Promise<void> => {
	ls()?.setItem(DEVICE_SECRET_KEY, secret);
};
export const deleteDeviceSecret = async (): Promise<void> => {
	ls()?.removeItem(DEVICE_SECRET_KEY);
};

export const getPendingDeviceSecret = async (): Promise<string | null> =>
	ls()?.getItem(PENDING_DEVICE_SECRET_KEY) ?? null;
export const setPendingDeviceSecret = async (secret: string): Promise<void> => {
	ls()?.setItem(PENDING_DEVICE_SECRET_KEY, secret);
};
export const clearPendingDeviceSecret = async (): Promise<void> => {
	ls()?.removeItem(PENDING_DEVICE_SECRET_KEY);
};

// Move pending -> active after the server approves the activation.
export const promotePendingDeviceSecret = async (): Promise<void> => {
	const pending = await getPendingDeviceSecret();
	if (!pending) return;
	await setDeviceSecret(pending);
	await clearPendingDeviceSecret();
};

export const getStoredActivationState = async (): Promise<DeviceActivationState | null> => {
	const raw = ls()?.getItem(DEVICE_ACTIVATION_KEY);
	if (!raw) return null;
	try {
		return JSON.parse(raw) as DeviceActivationState;
	} catch {
		ls()?.removeItem(DEVICE_ACTIVATION_KEY);
		return null;
	}
};
export const setStoredActivationState = async (s: DeviceActivationState): Promise<void> => {
	ls()?.setItem(DEVICE_ACTIVATION_KEY, JSON.stringify(s));
};
export const clearStoredActivationState = async (): Promise<void> => {
	ls()?.removeItem(DEVICE_ACTIVATION_KEY);
};
