// Low-level Tauri plugin-store wrapper. Used by deviceAuth (secrets) and tauriPersistStorage (settings cache).

'use client';

import { load, type Store } from '@tauri-apps/plugin-store';
import type { SecureStorage } from '@zorgo/universal/utils/deviceAuthStorage';

const storeCache = new Map<string, Promise<Store>>();

function getStore(path: string): Promise<Store> {
	let promise = storeCache.get(path);
	if (!promise) {
		promise = load(path, { autoSave: false, defaults: {} });
		storeCache.set(path, promise);
	}
	return promise;
}

export function createTauriStoreStorage(path: string): SecureStorage {
	return {
		getItem: async (key) => {
			const store = await getStore(path);
			const value = await store.get<string>(key);
			return value ?? null;
		},
		setItem: async (key, value) => {
			const store = await getStore(path);
			await store.set(key, value);
			await store.save();
		},
		deleteItem: async (key) => {
			const store = await getStore(path);
			await store.delete(key);
			await store.save();
		},
	};
}
