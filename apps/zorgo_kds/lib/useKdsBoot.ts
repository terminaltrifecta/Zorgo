// KDS boot orchestrator. Mirrors POS resolveDeviceSession + authenticateDevice + auth-change handling.
//
// Boot:        verifyDevice -> resolveSession -> (recover | re-auth | activation_required)
// Auth churn:  onAuthStateChange catches SIGNED_OUT and tries to re-auth from device secret
// Once auth:   OrderStore.start(locationId, "kitchen") + LogStore heartbeat (devices.last_seen)
// Activation:  startActivation() displays code; polled until approved -> verify + auth.

'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { supabase } from '@zorgo/universal/utils/supabase';
import OrderStore from '@zorgo/universal/store/OrderStore';
import LogStore from '@zorgo/universal/store/LogStore';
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
	sha256Hex,
	type DeviceActivationState,
} from './deviceAuth';

const APP_SOURCE = 'kitchen_display' as const;
const DEVICE_NAME = 'Tauri Kitchen Display';
const POLL_ACTIVATION_MS = 3_000;

export type KdsBootStatus = 'loading' | 'authenticated' | 'activation_required' | 'error';

export interface KdsBoot {
	status: KdsBootStatus;
	error: string | null;
	device: DeviceRecord | null;
	activation: DeviceActivationState | null;
	startActivation: (forceNew?: boolean) => Promise<DeviceActivationState | null>;
}

const matchesDevice = (user: { user_metadata?: { device_id?: unknown } } | null, d: DeviceRecord | null) =>
	!!(user && d && String(user.user_metadata?.device_id ?? '') === String(d.device_id));

export function useKdsBoot(): KdsBoot {
	const [status, setStatus] = useState<KdsBootStatus>('loading');
	const [error, setError] = useState<string | null>(null);
	const [device, setDevice] = useState<DeviceRecord | null>(null);
	const [activation, setActivation] = useState<DeviceActivationState | null>(null);
	// Refs so async callbacks (auth subscription, polling) always see latest values.
	const deviceRef = useRef<DeviceRecord | null>(null);
	const androidIdRef = useRef<string>('');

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
		return (data as DeviceRecord | null) ?? null;
	}, []);

	const authenticateDevice = useCallback(async (d: DeviceRecord): Promise<void> => {
		const secret = await getDeviceSecret();
		if (!d.android_id || !secret) throw new Error('Missing device secret or android id');
		const { email, password } = await fetchDeviceCredentials({
			androidId: d.android_id,
			deviceSecret: secret,
		});
		const { error: authErr } = await supabase.auth.signInWithPassword({ email, password });
		if (authErr) throw authErr;
		// Kill any prior sessions for this device user (e.g., an attacker's captured JWT)
		// so the new session is the only valid one. Best-effort: don't fail boot if it errors.
		void supabase.auth.signOut({ scope: 'others' }).catch(() => {});
	}, []);

	// existing session matching device -> done. else local sign-out, try re-auth, else activation_required.
	const resolveSession = useCallback(async (d: DeviceRecord | null) => {
		const { data } = await supabase.auth.getSession();
		const user = data.session?.user ?? null;
		if (user && matchesDevice(user, d)) {
			setStatus('authenticated');
			return;
		}
		if (user) await supabase.auth.signOut({ scope: 'local' });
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

	const startActivation = useCallback(async (forceNew = false): Promise<DeviceActivationState | null> => {
		if (!forceNew && activation?.status === 'pending') return activation;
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
		return next;
	}, [activation]);

	// Boot: load androidId + stored activation, verify device, resolve session.
	// Auth subscription is registered BEFORE getSession to catch INITIAL_SESSION.
	useEffect(() => {
		let cancelled = false;
		androidIdRef.current = getOrCreateAndroidId();

		const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event) => {
			if (cancelled) return;
			if (event !== 'SIGNED_OUT') return;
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
			setStatus('activation_required');
		});

		(async () => {
			try {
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
				} else {
					setStatus('activation_required');
				}
			} catch (err) {
				const msg = err instanceof Error ? err.message : 'Unknown error';
				console.error('[KdsBoot] init failed:', msg);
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
	}, [verifyDevice, resolveSession, authenticateDevice]);

	// Poll activation status while pending. On approval -> promote secret, verify, sign in.
	useEffect(() => {
		if (status !== 'activation_required' || !activation?.requestId) return;
		const id = setInterval(async () => {
			try {
				const next = await getActivationStatus(activation.requestId);
				const merged: DeviceActivationState = { ...activation, status: next };
				await setStoredActivationState(merged);
				setActivation(merged);
				if (next === 'approved' || next === 'claimed') {
					await promotePendingDeviceSecret();
					const verified = await verifyDevice();
					if (verified) {
						await clearStoredActivationState();
						setActivation(null);
						setDevice(verified);
						deviceRef.current = verified;
						await resolveSession(verified);
					}
				}
			} catch (err) {
				console.warn('[KdsBoot] activation poll failed:', err);
			}
		}, POLL_ACTIVATION_MS);
		return () => clearInterval(id);
	}, [status, activation, verifyDevice, resolveSession]);

	// Once authenticated: seed LogStore signature, start order store + heartbeat last_seen.
	useEffect(() => {
		if (status !== 'authenticated' || !device?.location_id) return;
		LogStore.getState().setSignature({
			project_id: Platforms.Pos,
			device_id: String(device.device_id),
			session_id: `kds_${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`,
			location_id: device.location_id,
		});
		LogStore.getState().startHeartbeat(() => ({ healthChecks: [] }));
		void OrderStore.getState().start(device.location_id, 'kitchen');

		return () => {
			LogStore.getState().stopHeartbeat();
			OrderStore.getState().cleanup();
		};
	}, [status, device]);

	return { status, error, device, activation, startActivation };
}
