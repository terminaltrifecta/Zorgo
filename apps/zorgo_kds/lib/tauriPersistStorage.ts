// Zustand persist adapter for Tauri (no reliable localStorage in production shell).

'use client';

import { load, type Store } from '@tauri-apps/plugin-store';
import type { StateStorage } from 'zustand/middleware';

const STORE_PATH = 'kds-device-settings-cache.json';

let storePromise: Promise<Store> | null = null;

function getStore() {
	if (!storePromise) {
		storePromise = load(STORE_PATH, { autoSave: false, defaults: {} });
	}
	return storePromise;
}

export function createTauriPersistStorage(): StateStorage {
	return {
		getItem: async (name) => {
			const store = await getStore();
			const value = await store.get<string>(name);
			return value ?? null;
		},
		setItem: async (name, value) => {
			const store = await getStore();
			await store.set(name, value);
			await store.save();
		},
		removeItem: async (name) => {
			const store = await getStore();
			await store.delete(name);
			await store.save();
		},
	};
}
