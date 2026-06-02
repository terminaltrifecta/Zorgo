// Zustand persist adapter for Tauri (no reliable localStorage in production shell).

'use client';

import type { StateStorage } from 'zustand/middleware';
import { createTauriStoreStorage } from './tauriStoreStorage';

const STORE_PATH = 'kds-device-settings-cache.json';

export function createTauriPersistStorage(): StateStorage {
	return createTauriStoreStorage(STORE_PATH);
}
