// KDS platform adapter — same shape as packages/zorgo/native/utils/deviceAuth.ts.
//
// Layer 1: @zorgo/universal/utils/deviceAuth          (protocol — API calls, sha256Hex, types)
// Layer 2: @zorgo/universal/utils/deviceAuthStorage   (shared secret/activation key layout)
// Layer 3: this file                                  (Tauri plugin-store, or getStorage() in dev)

import { isTauri } from '@tauri-apps/api/core';
import { getStorage } from '@zorgo/universal/utils/misc';
import {
	createDeviceAuthStorage,
	type SecureStorage,
} from '@zorgo/universal/utils/deviceAuthStorage';
import { createTauriStoreStorage } from './tauriStoreStorage';

export {
	createActivationRequest,
	generateDeviceSecret,
	getActivationStatus,
	sha256Hex,
	type DeviceActivationState,
	type DeviceActivationStatus,
} from '@zorgo/universal/utils/authUtils';

const DEVICE_UUID_KEY = 'zorgo.kds.device_uuid';
const TAURI_SECRETS_PATH = 'kds-device-secrets.json';

function createLocalStorageAdapter(): SecureStorage {
	const storage = getStorage();
	return {
		getItem: async (key) => storage?.getItem(key) ?? null,
		setItem: async (key, value) => { storage?.setItem(key, value); },
		deleteItem: async (key) => { storage?.removeItem(key); },
	};
}

function createKdsSecureStorage(): SecureStorage {
	if (typeof window !== 'undefined' && isTauri()) {
		return createTauriStoreStorage(TAURI_SECRETS_PATH);
	}
	return createLocalStorageAdapter();
}

export const authStorage = createDeviceAuthStorage(createKdsSecureStorage());

export const {
	getDeviceSecret,
	deleteDeviceSecret,
	getPendingDeviceSecret,
	setPendingDeviceSecret,
	clearPendingDeviceSecret,
	promotePendingDeviceSecret,
	getStoredActivationState,
	setStoredActivationState,
	clearStoredActivationState,
} = authStorage;

/** KDS has no hardware android_id — persist a UUID as devices.android_id. */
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
