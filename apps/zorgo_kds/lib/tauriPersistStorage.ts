// Zustand persist adapter — DeviceSettingsStore cache in Tauri (no reliable localStorage in shell).

'use client';

import type { StateStorage } from 'zustand/middleware';
import { createTauriStoreStorage } from './tauriStoreStorage';

const STORE_PATH = 'kds-device-settings-cache.json';

export function createTauriPersistStorage(): StateStorage {
	const storage = createTauriStoreStorage(STORE_PATH);
	return {
		getItem: storage.getItem,
		setItem: storage.setItem,
		removeItem: storage.deleteItem,
	};
}
