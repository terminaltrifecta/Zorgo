// KDS device pairing storage — Tauri plugin-store in desktop shell, localStorage in browser dev.
//
// getOrCreateAndroidId -> persistent UUID on first boot (devices.android_id column).

import { isTauri } from '@tauri-apps/api/core';
import {
	createActivationRequest,
	getActivationStatus,
	fetchDeviceCredentials,
	generateDeviceSecret,
	sha256Hex,
	type DeviceActivationState,
	type DeviceActivationStatus,
	type DeviceCredentialsResponse,
} from '@zorgo/universal/utils/deviceAuth';
import {
	createDeviceAuthStorage,
	type SecureStorage,
} from '@zorgo/universal/utils/deviceAuthStorage';
import { createTauriStoreStorage } from './tauriStoreStorage';

export {
	createActivationRequest,
	getActivationStatus,
	fetchDeviceCredentials,
	generateDeviceSecret,
	sha256Hex,
	type DeviceActivationState,
	type DeviceActivationStatus,
	type DeviceCredentialsResponse,
};

const DEVICE_UUID_KEY = 'zorgo.kds.device_uuid';
const TAURI_SECRETS_PATH = 'kds-device-secrets.json';

function createLocalStorageAdapter(): SecureStorage {
	return {
		getItem: async (key) =>
			typeof window !== 'undefined' ? window.localStorage.getItem(key) : null,
		setItem: async (key, value) => {
			window.localStorage.setItem(key, value);
		},
		deleteItem: async (key) => {
			window.localStorage.removeItem(key);
		},
	};
}

function createKdsSecureStorage(): SecureStorage {
	if (typeof window !== 'undefined' && isTauri()) {
		return createTauriStoreStorage(TAURI_SECRETS_PATH);
	}
	return createLocalStorageAdapter();
}

const authStorage = createDeviceAuthStorage(createKdsSecureStorage());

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
} = authStorage;

export async function getOrCreateAndroidId(): Promise<string> {
	const storage = createKdsSecureStorage();
	const existing = await storage.getItem(DEVICE_UUID_KEY);
	if (existing) return existing;

	const id =
		typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
			? crypto.randomUUID()
			: `kds_${Date.now()}_${Math.random().toString(36).slice(2)}`;

	await storage.setItem(DEVICE_UUID_KEY, id);
	return id;
}
