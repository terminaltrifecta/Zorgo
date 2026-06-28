// Platform-agnostic secret + activation persistence for device pairing.
// Hosts inject SecureStorage (Expo SecureStore, Tauri plugin-store, localStorage, …).
// Keys must stay stable so activation survives app swaps — see deviceAuth.ts constants.

import {
	DEVICE_ACTIVATION_KEY,
	DEVICE_SECRET_KEY,
	PENDING_DEVICE_SECRET_KEY,
	type DeviceActivationState,
} from "./authUtils";

export interface SecureStorage {
	getItem(key: string): Promise<string | null>;
	setItem(key: string, value: string): Promise<void>;
	deleteItem(key: string): Promise<void>;
}

export interface DeviceAuthStorage {
	getDeviceSecret: () => Promise<string | null>;
	setDeviceSecret: (secret: string) => Promise<void>;
	deleteDeviceSecret: () => Promise<void>;
	getPendingDeviceSecret: () => Promise<string | null>;
	setPendingDeviceSecret: (secret: string) => Promise<void>;
	clearPendingDeviceSecret: () => Promise<void>;
	promotePendingDeviceSecret: () => Promise<void>;
	getStoredActivationState: () => Promise<DeviceActivationState | null>;
	setStoredActivationState: (state: DeviceActivationState) => Promise<void>;
	clearStoredActivationState: () => Promise<void>;
}

export function createDeviceAuthStorage(
	storage: SecureStorage,
): DeviceAuthStorage {
	const getDeviceSecret = () => storage.getItem(DEVICE_SECRET_KEY);
	const setDeviceSecret = (secret: string) =>
		storage.setItem(DEVICE_SECRET_KEY, secret);
	const deleteDeviceSecret = () => storage.deleteItem(DEVICE_SECRET_KEY);

	const getPendingDeviceSecret = () =>
		storage.getItem(PENDING_DEVICE_SECRET_KEY);
	const setPendingDeviceSecret = (secret: string) =>
		storage.setItem(PENDING_DEVICE_SECRET_KEY, secret);
	const clearPendingDeviceSecret = () =>
		storage.deleteItem(PENDING_DEVICE_SECRET_KEY);

	const promotePendingDeviceSecret = async () => {
		const pending = await getPendingDeviceSecret();
		if (!pending) return;
		await setDeviceSecret(pending);
		await clearPendingDeviceSecret();
	};

	const getStoredActivationState =
		async (): Promise<DeviceActivationState | null> => {
			const raw = await storage.getItem(DEVICE_ACTIVATION_KEY);
			if (!raw) return null;
			try {
				return JSON.parse(raw) as DeviceActivationState;
			} catch {
				await storage.deleteItem(DEVICE_ACTIVATION_KEY);
				return null;
			}
		};

	const setStoredActivationState = (state: DeviceActivationState) =>
		storage.setItem(DEVICE_ACTIVATION_KEY, JSON.stringify(state));

	const clearStoredActivationState = () =>
		storage.deleteItem(DEVICE_ACTIVATION_KEY);

	return {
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
	};
}
