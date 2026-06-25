// KDS device/session auth store. supabase here is always the universal singleton — never a new client.

import { create } from 'zustand';
import type { Subscription, User } from '@supabase/supabase-js';
import { isTauri } from '@tauri-apps/api/core';
import { supabase } from '@zorgo/universal/utils/supabase';
import DeviceSettingsStore, { setDeviceSettingsPersistStorage } from '@zorgo/universal/store/DeviceSettingsStore';
import LogStore from '@zorgo/universal/store/LogStore';
import { buildUniversalSignal } from '@zorgo/universal/deviceHealth';
import { resolveDeviceCredentialSession } from '@zorgo/universal/utils/deviceSession';
import type { DeviceRecord } from '@zorgo/universal/interfaces';
import {
	createActivationRequest,
	fetchDeviceByAndroidId,
	fetchDeviceCredentials,
	generateDeviceSecret,
	getActivationStatus,
	getDeviceSecret,
	getStoredActivationState,
	getOrCreateAndroidId,
	promotePendingDeviceSecret,
	clearStoredActivationState,
	setPendingDeviceSecret,
	setStoredActivationState,
	isDeviceCredentialsError,
	sha256Hex,
	wipeLocalDeviceCredentials,
	type DeviceActivationState,
} from '@/lib/deviceAuth';
import { createTauriPersistStorage } from '@/lib/tauriPersistStorage';

export type KdsBootStatus =
	| 'loading'
	| 'authenticated'
	| 'signed_out'
	| 'activation_required'
	| 'error';

const APP_SOURCE = 'kitchen_display' as const;
const DEVICE_NAME = 'Tauri Kitchen Display';
export const POLL_ACTIVATION_MS = 3_000;

// DeviceSettingsStore persists via the Tauri store in the shell (no reliable localStorage).
if (typeof window !== 'undefined' && isTauri()) {
	setDeviceSettingsPersistStorage(createTauriPersistStorage());
}

function trackKdsSignal(
	key: 'activation_started' | 'activation_approved' | 'activation_failed' | 'device_verified',
	opts: { failureReason?: string; deviceId?: number; details?: Record<string, unknown> } = {},
) {
	void LogStore.getState().trackHealthSignal(
		buildUniversalSignal(key, {
			deviceId: opts.deviceId,
			failureReason: opts.failureReason ?? null,
			details: opts.details,
		}),
	);
}

interface KdsDeviceState {
	status: KdsBootStatus;
	error: string | null;
	user: User | null;
	device: DeviceRecord | null;
	activation: DeviceActivationState | null;
	reauthPending: boolean;

	// Internal boot state (were refs/locals in the old hook).
	androidId: string;
	skipAutoReauth: boolean;
	initialized: boolean;
	authSubscription: Subscription | null;

	// Lifecycle (call once, from KdsMount).
	attachAuthListener: () => void;
	initialize: () => Promise<void>;
	cleanup: () => void;

	// Auth/device actions.
	syncUser: () => Promise<void>;
	verifyDevice: () => Promise<DeviceRecord | null>;
	authenticateDevice: (device: DeviceRecord) => Promise<void>;
	resolveSession: (device: DeviceRecord | null) => Promise<void>;
	clearLocalDeviceState: () => Promise<void>;

	// Activation actions.
	startActivation: (forceNew?: boolean) => Promise<DeviceActivationState | null>;
	refreshActivationStatus: () => Promise<DeviceActivationState | null>;
	completeActivationAfterApproval: () => Promise<boolean>;

	// User-facing actions.
	signOut: () => Promise<void>;
	forceReauth: () => Promise<void>;
}

const useKdsDeviceStore = create<KdsDeviceState>((set, get) => ({
	status: 'loading',
	error: null,
	user: null,
	device: null,
	activation: null,
	reauthPending: false,

	androidId: '',
	skipAutoReauth: false,
	initialized: false,
	authSubscription: null,

	attachAuthListener: () => {
		if (get().authSubscription) return;
		const {
			data: { subscription },
		} = supabase.auth.onAuthStateChange(async (event, session) => {
			if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION') {
				set({ user: session?.user ?? null });
				return;
			}
			if (event !== 'SIGNED_OUT') return;

			if (get().skipAutoReauth) {
				set({
					skipAutoReauth: false,
					user: null,
					status: get().device?.active ? 'signed_out' : 'activation_required',
				});
				return;
			}

			const d = get().device;
			if (d?.active) {
				try {
					await get().authenticateDevice(d);
					set({ status: 'authenticated' });
					return;
				} catch (err) {
					console.warn('[KdsDeviceStore] re-auth on SIGNED_OUT failed:', err);
				}
			}
			set({ user: null, status: 'activation_required' });
		});
		set({ authSubscription: subscription });
	},

	initialize: async () => {
		if (get().initialized) return;
		set({ initialized: true });
		try {
			const androidId = await getOrCreateAndroidId();
			set({ androidId });

			const stored = await getStoredActivationState();
			if (stored) set({ activation: stored });

			const verified = await get().verifyDevice();
			if (verified) {
				await clearStoredActivationState();
				set({ activation: null, device: verified });
				await get().resolveSession(verified);
			} else if (stored?.status === 'approved' || stored?.status === 'claimed') {
				set({ user: null });
				const completed = await get().completeActivationAfterApproval();
				if (!completed) set({ status: 'activation_required' });
			} else {
				set({ user: null, status: 'activation_required' });
			}
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Unknown error';
			console.error('[KdsDeviceStore] init failed:', msg);
			trackKdsSignal('activation_failed', { failureReason: msg });
			LogStore.getState().error(`[KDS] Boot init failed: ${msg}`);
			set({ error: msg, status: 'error' });
		}
	},

	cleanup: () => {
		get().authSubscription?.unsubscribe();
		set({ authSubscription: null });
	},

	syncUser: async () => {
		const { data } = await supabase.auth.getSession();
		set({ user: data.session?.user ?? null });
	},

	verifyDevice: async () => {
		try {
			const record = await fetchDeviceByAndroidId(get().androidId);
			if (record) {
				trackKdsSignal('device_verified', { deviceId: record.device_id });
				LogStore.getState().info(`[KDS] Device verified: ${record.device_id}`);
			}
			return record;
		} catch (err) {
			set({ error: err instanceof Error ? err.message : 'Device lookup failed' });
			return null;
		}
	},

	authenticateDevice: async (d) => {
		const secret = await getDeviceSecret();
		if (!d.android_id || !secret) throw new Error('Missing device secret or android id');
		try {
			const { email, password } = await fetchDeviceCredentials({
				androidId: d.android_id,
				deviceSecret: secret,
			});
			const { error: authErr } = await supabase.auth.signInWithPassword({ email, password });
			if (authErr) throw authErr;
			await get().syncUser();
		} catch (err) {
			if (isDeviceCredentialsError(err)) await get().clearLocalDeviceState();
			throw err;
		}
	},

	resolveSession: async (d) => {
		const result = await resolveDeviceCredentialSession({
			supabase,
			device: d,
			authenticateDevice: get().authenticateDevice,
			onReauthError: (err) => console.warn('[KdsDeviceStore] device re-auth failed:', err),
		});
		if (result.status === 'recovered') {
			set({ user: result.user, status: 'authenticated' });
			return;
		}
		if (result.status === 'reauthenticated') {
			set({ status: 'authenticated' });
			return;
		}
		set({ user: null, status: 'activation_required' });
	},

	clearLocalDeviceState: async () => {
		await wipeLocalDeviceCredentials();
		set({ device: null, activation: null });
	},

	startActivation: async (forceNew = false) => {
		const activation = get().activation;
		if (!forceNew && activation?.status === 'pending') return activation;

		if (!forceNew && (activation?.status === 'approved' || activation?.status === 'claimed')) {
			await get().completeActivationAfterApproval();
			return activation;
		}

		const existing = await getDeviceSecret();
		let secret = existing;
		if (!secret || forceNew) {
			secret = generateDeviceSecret();
			await setPendingDeviceSecret(secret);
		}
		const next = await createActivationRequest({
			androidId: get().androidId,
			appSource: APP_SOURCE,
			deviceName: DEVICE_NAME,
			deviceSecretHash: await sha256Hex(secret),
		});
		await setStoredActivationState(next);
		set({ activation: next });
		trackKdsSignal('activation_started', { details: { request_id: next.requestId } });
		LogStore.getState().info(`[KDS] Activation started: ${next.activationCode}`);
		return next;
	},

	refreshActivationStatus: async () => {
		const activation = get().activation;
		if (activation?.status !== 'pending' || !activation.requestId) return activation ?? null;
		const requestId = activation.requestId;
		try {
			const nextStatus = await getActivationStatus(requestId);
			const prev = get().activation;
			if (!prev || prev.requestId !== requestId) return prev;
			const merged = { ...prev, status: nextStatus };
			void setStoredActivationState(merged);
			set({ activation: merged });

			if (nextStatus === 'approved' || nextStatus === 'claimed') {
				trackKdsSignal('activation_approved');
				LogStore.getState().info('[KDS] Activation approved');
				await get().completeActivationAfterApproval();
			}
			if (nextStatus === 'rejected') {
				trackKdsSignal('activation_failed', { failureReason: 'Activation rejected' });
				LogStore.getState().warn('[KDS] Activation rejected');
			}
			return merged;
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Activation poll failed';
			console.warn('[KdsDeviceStore] activation poll failed:', err);
			trackKdsSignal('activation_failed', { failureReason: msg });
			return get().activation;
		}
	},

	completeActivationAfterApproval: async () => {
		await promotePendingDeviceSecret();
		const secret = await getDeviceSecret();
		const androidId = get().androidId;
		if (!androidId || !secret) {
			set({ error: 'Missing device credentials after approval' });
			return false;
		}
		try {
			const creds = await fetchDeviceCredentials({ androidId, deviceSecret: secret });
			const { error: authErr } = await supabase.auth.signInWithPassword({
				email: creds.email,
				password: creds.password,
			});
			if (authErr) throw authErr;
			await get().syncUser();

			let record = await get().verifyDevice();
			if (!record) {
				record = {
					device_id: creds.deviceId,
					location_id: creds.locationId,
					android_id: androidId,
					active: true,
					device_type: 0,
					device_name: DEVICE_NAME,
					last_seen: null,
					app_source: APP_SOURCE,
				};
			}

			await clearStoredActivationState();
			const sess = await supabase.auth.getSession();
			set({
				activation: null,
				device: record,
				user: sess.data.session?.user ?? null,
				status: 'authenticated',
				error: null,
			});
			return true;
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Failed to finish pairing';
			console.warn('[KdsDeviceStore] complete activation failed:', err);
			if (isDeviceCredentialsError(err)) await get().clearLocalDeviceState();
			set({ error: msg });
			trackKdsSignal('activation_failed', { failureReason: msg });
			return false;
		}
	},

	signOut: async () => {
		set({ skipAutoReauth: true });
		await supabase.auth.signOut({ scope: 'local' });
		set({ user: null, status: get().device?.active ? 'signed_out' : 'activation_required' });
	},

	forceReauth: async () => {
		const d = get().device;
		if (!d?.active || get().reauthPending) return;
		set({ reauthPending: true, error: null, skipAutoReauth: true });
		try {
			await supabase.auth.signOut({ scope: 'local' });
			await get().authenticateDevice(d);
			set({ status: 'authenticated' });
			await DeviceSettingsStore.getState().reloadSettings();
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Re-auth failed';
			console.warn('[KdsDeviceStore] force re-auth failed:', err);
			set({ error: msg, status: 'signed_out' });
		} finally {
			set({ skipAutoReauth: false, reauthPending: false });
		}
	},
}));

export default useKdsDeviceStore;
