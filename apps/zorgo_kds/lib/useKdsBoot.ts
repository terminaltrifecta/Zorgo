// KDS boot orchestrator. Mirrors POS resolveDeviceSession + authenticateDevice + auth-change handling.
//
// Boot:        verifyDevice -> resolveSession -> (recover | re-auth | activation_required)
// Auth churn:  onAuthStateChange catches SIGNED_OUT and tries to re-auth from device secret
// Once auth:   OrderStore.start(locationId, "kitchen") + LogStore heartbeat (devices.last_seen)
// Activation:  startActivation() displays code; polled until approved -> verify + auth.

'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import type { User } from '@supabase/supabase-js';
import { isTauri } from '@tauri-apps/api/core';
import { supabase } from '@zorgo/universal/utils/supabase';
import OrderStore from '@zorgo/universal/store/OrderStore';
import LocationStore from '@zorgo/universal/store/LocationStore';
import useInventoryStore from '@zorgo/universal/store/InventoryStore';
import DeviceSettingsStore, { setDeviceSettingsPersistStorage } from '@zorgo/universal/store/DeviceSettingsStore';
import LogStore from '@zorgo/universal/store/LogStore';
import { buildUniversalSignal } from '@zorgo/universal/deviceHealth';
import { Platforms } from '@zorgo/universal/interfaces';
import type { DeviceRecord } from '@zorgo/universal/interfaces';
import {
	createActivationRequest,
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
} from './deviceAuth';
import { createTauriPersistStorage } from './tauriPersistStorage';

export type KdsBootStatus =
	| 'loading'
	| 'authenticated'
	| 'signed_out'
	| 'activation_required'
	| 'error';

export interface KdsBoot {
	status: KdsBootStatus;
	error: string | null;
	user: User | null;
	device: DeviceRecord | null;
	activation: DeviceActivationState | null;
	reauthPending: boolean;
	startActivation: (forceNew?: boolean) => Promise<DeviceActivationState | null>;
	signOut: () => Promise<void>;
	forceReauth: () => Promise<void>;
}

if (typeof window !== 'undefined' && isTauri()) {
  setDeviceSettingsPersistStorage(createTauriPersistStorage());
}

const APP_SOURCE = 'kitchen_display' as const;
const DEVICE_NAME = 'Tauri Kitchen Display';
const POLL_ACTIVATION_MS = 3_000;

const matchesDevice = (user: { user_metadata?: { device_id?: unknown } } | null, d: DeviceRecord | null) =>
	!!(user && d && String(user.user_metadata?.device_id ?? '') === String(d.device_id));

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

export function useKdsBoot(): KdsBoot {
	const [status, setStatus] = useState<KdsBootStatus>('loading');
	const [error, setError] = useState<string | null>(null);
	const [user, setUser] = useState<User | null>(null);
	const [device, setDevice] = useState<DeviceRecord | null>(null);
	const [activation, setActivation] = useState<DeviceActivationState | null>(null);
	const [reauthPending, setReauthPending] = useState(false);
	const deviceRef = useRef<DeviceRecord | null>(null);
	const androidIdRef = useRef<string>('');
	const skipAutoReauthRef = useRef(false);

	const syncUser = useCallback(async () => {
		const { data } = await supabase.auth.getSession();
		setUser(data.session?.user ?? null);
	}, []);

	const verifyDevice = useCallback(async (): Promise<DeviceRecord | null> => {
		const { data, error: qErr } = await supabase
			.from('devices')
			.select('*')
			.eq('android_id', androidIdRef.current)
			.maybeSingle();
		if (qErr) {
			setError(qErr.message);
			return null;
		}
		const record = (data as DeviceRecord | null) ?? null;
		if (record) {
			trackKdsSignal('device_verified', { deviceId: record.device_id });
			LogStore.getState().info(`[KDS] Device verified: ${record.device_id}`);
		}
		return record;
	}, []);

	const clearLocalDeviceState = useCallback(async () => {
		await wipeLocalDeviceCredentials();
		setDevice(null);
		deviceRef.current = null;
		setActivation(null);
	}, []);

	const authenticateDevice = useCallback(async (d: DeviceRecord): Promise<void> => {
		const secret = await getDeviceSecret();
		if (!d.android_id || !secret) throw new Error('Missing device secret or android id');
		try {
			const { email, password } = await fetchDeviceCredentials({
				androidId: d.android_id,
				deviceSecret: secret,
			});
			const { error: authErr } = await supabase.auth.signInWithPassword({ email, password });
			if (authErr) throw authErr;
			await syncUser();
		} catch (err) {
			if (isDeviceCredentialsError(err)) {
				await clearLocalDeviceState();
			}
			throw err;
		}
	}, [syncUser, clearLocalDeviceState]);

	const resolveSession = useCallback(async (d: DeviceRecord | null) => {
		const { data } = await supabase.auth.getSession();
		const sessionUser = data.session?.user ?? null;
		if (sessionUser && matchesDevice(sessionUser, d)) {
			setUser(sessionUser);
			setStatus('authenticated');
			return;
		}
		if (sessionUser) await supabase.auth.signOut({ scope: 'local' });
		setUser(null);
		if (d?.active) {
			try {
				await authenticateDevice(d);
				setStatus('authenticated');
				return;
			} catch (err) {
				console.warn('[KdsBoot] device re-auth failed:', err);
			}
		}
		setStatus('activation_required');
	}, [authenticateDevice]);

	const completeActivationAfterApproval = useCallback(async (): Promise<boolean> => {
		await promotePendingDeviceSecret();
		const secret = await getDeviceSecret();
		const androidId = androidIdRef.current;
		if (!androidId || !secret) {
			setError('Missing device credentials after approval');
			return false;
		}

		try {
			const creds = await fetchDeviceCredentials({ androidId, deviceSecret: secret });
			const { error: authErr } = await supabase.auth.signInWithPassword({
				email: creds.email,
				password: creds.password,
			});
			if (authErr) throw authErr;
			await syncUser();

			let record = await verifyDevice();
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
			setActivation(null);
			setDevice(record);
			deviceRef.current = record;
			setUser((await supabase.auth.getSession()).data.session?.user ?? null);
			setStatus('authenticated');
			setError(null);
			return true;
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Failed to finish pairing';
			console.warn('[KdsBoot] complete activation failed:', err);
			if (isDeviceCredentialsError(err)) {
				await clearLocalDeviceState();
			}
			setError(msg);
			trackKdsSignal('activation_failed', { failureReason: msg });
			return false;
		}
	}, [syncUser, verifyDevice, clearLocalDeviceState]);

	const startActivation = useCallback(async (forceNew = false): Promise<DeviceActivationState | null> => {
		if (!forceNew && activation?.status === 'pending') return activation;

		if (
			!forceNew &&
			(activation?.status === 'approved' || activation?.status === 'claimed')
		) {
			await completeActivationAfterApproval();
			return activation;
		}

		const existing = await getDeviceSecret();
		let secret = existing;
		if (!secret || forceNew) {
			secret = generateDeviceSecret();
			await setPendingDeviceSecret(secret);
		}
		const next = await createActivationRequest({
			androidId: androidIdRef.current,
			appSource: APP_SOURCE,
			deviceName: DEVICE_NAME,
			deviceSecretHash: await sha256Hex(secret),
		});
		await setStoredActivationState(next);
		setActivation(next);
		trackKdsSignal('activation_started', { details: { request_id: next.requestId } });
		LogStore.getState().info(`[KDS] Activation started: ${next.activationCode}`);
		return next;
	}, [activation, completeActivationAfterApproval]);

	const signOut = useCallback(async () => {
		skipAutoReauthRef.current = true;
		await supabase.auth.signOut({ scope: 'local' });
		setUser(null);
		setStatus(deviceRef.current?.active ? 'signed_out' : 'activation_required');
	}, []);

	const forceReauth = useCallback(async () => {
		const d = deviceRef.current;
		if (!d?.active || reauthPending) return;
		setReauthPending(true);
		setError(null);
		skipAutoReauthRef.current = true;
		try {
			await supabase.auth.signOut({ scope: 'local' });
			await authenticateDevice(d);
			setStatus('authenticated');
			await DeviceSettingsStore.getState().reloadSettings();
		} catch (err) {
			const msg = err instanceof Error ? err.message : 'Re-auth failed';
			console.warn('[KdsBoot] force re-auth failed:', err);
			setError(msg);
			setStatus('signed_out');
		} finally {
			skipAutoReauthRef.current = false;
			setReauthPending(false);
		}
	}, [authenticateDevice, reauthPending]);

	useEffect(() => {
		let cancelled = false;

		const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
			if (cancelled) return;
			if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION') {
				setUser(session?.user ?? null);
				return;
			}
			if (event !== 'SIGNED_OUT') return;

			if (skipAutoReauthRef.current) {
				skipAutoReauthRef.current = false;
				setUser(null);
				setStatus(deviceRef.current?.active ? 'signed_out' : 'activation_required');
				return;
			}

			const d = deviceRef.current;
			if (d?.active) {
				try {
					await authenticateDevice(d);
					setStatus('authenticated');
					return;
				} catch (err) {
					console.warn('[KdsBoot] re-auth on SIGNED_OUT failed:', err);
				}
			}
			setUser(null);
			setStatus('activation_required');
		});

		(async () => {
			try {
				androidIdRef.current = await getOrCreateAndroidId();
				if (cancelled) return;

				const stored = await getStoredActivationState();
				if (stored && !cancelled) setActivation(stored);

				const verified = await verifyDevice();
				if (cancelled) return;

				if (verified) {
					await clearStoredActivationState();
					setActivation(null);
					setDevice(verified);
					deviceRef.current = verified;
					await resolveSession(verified);
				} else if (
					stored?.status === 'approved' ||
					stored?.status === 'claimed'
				) {
					setUser(null);
					const completed = await completeActivationAfterApproval();
					if (!completed) setStatus('activation_required');
				} else {
					setUser(null);
					setStatus('activation_required');
				}
			} catch (err) {
				const msg = err instanceof Error ? err.message : 'Unknown error';
				console.error('[KdsBoot] init failed:', msg);
				trackKdsSignal('activation_failed', { failureReason: msg });
				LogStore.getState().error(`[KDS] Boot init failed: ${msg}`);
				if (!cancelled) {
					setError(msg);
					setStatus('error');
				}
			}
		})();

		return () => {
			cancelled = true;
			subscription.unsubscribe();
		};
	}, [verifyDevice, resolveSession, authenticateDevice, syncUser, completeActivationAfterApproval]);

	// Poll whenever activation is pending (boot screen or settings re-activate).
	useEffect(() => {
		if (activation?.status !== 'pending' || !activation.requestId) return;
		const requestId = activation.requestId;
		const id = setInterval(async () => {
			try {
				const next = await getActivationStatus(requestId);
				setActivation((prev) => {
					if (!prev || prev.requestId !== requestId) return prev;
					const merged = { ...prev, status: next };
					void setStoredActivationState(merged);
					return merged;
				});
				if (next === 'approved' || next === 'claimed') {
					trackKdsSignal('activation_approved');
					LogStore.getState().info('[KDS] Activation approved');
					await completeActivationAfterApproval();
				}
				if (next === 'rejected') {
					trackKdsSignal('activation_failed', { failureReason: 'Activation rejected' });
					LogStore.getState().warn('[KDS] Activation rejected');
				}
			} catch (err) {
				const msg = err instanceof Error ? err.message : 'Activation poll failed';
				console.warn('[KdsBoot] activation poll failed:', err);
				trackKdsSignal('activation_failed', { failureReason: msg });
			}
		}, POLL_ACTIVATION_MS);
		return () => clearInterval(id);
	}, [activation?.requestId, activation?.status, completeActivationAfterApproval]);

	// Retry finishing pairing if we already know the code was approved.
	useEffect(() => {
		if (activation?.status !== 'approved' && activation?.status !== 'claimed') return;
		if (status === 'authenticated') return;
		void completeActivationAfterApproval();
	}, [activation?.status, status, completeActivationAfterApproval]);

	useEffect(() => {
		if (status !== 'authenticated' || !device?.location_id) return;
		LogStore.getState().setSignature({
			project_id: Platforms.KitchenDisplay,
			device_id: String(device.device_id),
			session_id: `kds_${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`,
			location_id: device.location_id,
		});
		LogStore.getState().startHeartbeat(() => ({ healthChecks: [] }));
		OrderStore.getState().setSupabaseClient(supabase);
		void OrderStore.getState().start(device.location_id);
		void DeviceSettingsStore.getState().initialize(device.device_id, Platforms.KitchenDisplay);

		void (async () => {
			await LocationStore.getState().initialize({
				device,
				user: user ?? undefined,
			});
			await useInventoryStore.getState().loadComponents();
		})();

		return () => {
			LogStore.getState().stopHeartbeat();
			OrderStore.getState().cleanup();
			DeviceSettingsStore.getState().cleanup();
		};
	}, [status, device, user]);

	return {
		status,
		error,
		user,
		device,
		activation,
		reauthPending,
		startActivation,
		signOut,
		forceReauth,
	};
}
