// KDS platform adapter — same shape as packages/zorgo/native/utils/deviceAuth.ts.
//
// Layer 1: @zorgo/universal/utils/deviceAuth          (protocol — API calls, sha256Hex, types)
// Layer 2: @zorgo/universal/utils/deviceAuthStorage   (shared secret/activation key layout)
// Layer 3: this file                                  (Tauri plugin-store, or getStorage() in dev)
//
// Boot code should import device auth only from here, not from universal directly.

import { isTauri } from '@tauri-apps/api/core';
import { getStorage } from '@zorgo/universal/utils/misc';
import { supabase } from '@zorgo/universal/utils/supabase';
import type { DeviceRecord } from '@zorgo/universal/interfaces';
import {
	createDeviceAuthStorage,
	type SecureStorage,
} from '@zorgo/universal/utils/deviceAuthStorage';
import { createTauriStoreStorage } from './tauriStoreStorage';

export {
	createActivationRequest,
	fetchDeviceCredentials,
	generateDeviceSecret,
	getActivationStatus,
	sha256Hex,
	type DeviceActivationState,
	type DeviceActivationStatus,
	type DeviceCredentialsResponse,
} from '@zorgo/universal/utils/deviceAuth';

const DEVICE_UUID_KEY = 'zorgo.kds.device_uuid';
const TAURI_SECRETS_PATH = 'kds-device-secrets.json';

function createLocalStorageAdapter(): SecureStorage {
	const storage = getStorage();
	return {
		getItem: async (key) => storage?.getItem(key) ?? null,
		setItem: async (key, value) => {
			storage?.setItem(key, value);
		},
		deleteItem: async (key) => {
			storage?.removeItem(key);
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
	deleteDeviceSecret,
	getPendingDeviceSecret,
	setPendingDeviceSecret,
	clearPendingDeviceSecret,
	promotePendingDeviceSecret,
	getStoredActivationState,
	setStoredActivationState,
	clearStoredActivationState,
} = authStorage;

/** Only explicit 403 rejections from POST /device-auth/credentials — not network/5xx failures. */
const CREDENTIALS_REJECTION_MESSAGES = new Set([
	'Device not registered or inactive',
	'Invalid device secret',
]);

export function isDeviceCredentialsError(err: unknown): boolean {
	if (!(err instanceof Error)) return false;
	return CREDENTIALS_REJECTION_MESSAGES.has(err.message);
}

/** Clear local pairing state after server-side deregister or invalid secret. */
export async function wipeLocalDeviceCredentials(): Promise<void> {
	await clearStoredActivationState();
	await clearPendingDeviceSecret();
	await deleteDeviceSecret();
}

/** Look up the devices row paired to this install's android_id (UUID). Keeps raw `devices`
 *  table access in the device-auth boundary instead of the React boot hook. Throws on query error. */
export async function fetchDeviceByAndroidId(androidId: string): Promise<DeviceRecord | null> {
	const { data, error } = await supabase
		.from('devices')
		.select('*')
		.eq('android_id', androidId)
		.maybeSingle();
	if (error) throw new Error(error.message);
	return (data as DeviceRecord | null) ?? null;
}

/** KDS has no hardware android_id — persist a UUID as devices.android_id. POS uses DeviceInfo.getAndroidId(). */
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
