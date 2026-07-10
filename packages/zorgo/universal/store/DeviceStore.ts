// Universal device auth store — platform adapters injected at initialize() time.
// No zustand persist; secrets live in platform SecureStorage via adapter.authStorage.
//
// Two-layer token resilience:
//   1. 5-min proactive interval calls verifyDevice() before expiry window
//   2. getToken() lazy check (60s buffer) calls verifyDevice() before returning

import { create } from "zustand";
import type { AppSource, DeviceRecord } from "../interfaces";
import { supabase } from "../utils/supabase";
import { setDeviceToken } from "../utils/deviceToken";
import {
	createActivationRequest,
	decodeJwtPayload,
	fetchDeviceToken,
	generateDeviceSecret,
	getActivationStatus,
	sha256Hex,
	type DeviceActivationState,
} from "../utils/authUtils";
import type { DeviceAuthStorage } from "../utils/deviceAuthStorage";
import { log, device } from "../log";

export type DeviceStatus =
	| "loading"
	| "authenticated"
	| "activation_required"
	| "connection_error"
	| "error";

export interface DeviceAdapter {
	getAndroidId: () => Promise<string>;
	getDeviceName: () => Promise<string> | string;
	authStorage: DeviceAuthStorage;
}

interface DeviceState {
	status: DeviceStatus;
	error: string | null;
	device: DeviceRecord | null;
	androidId: string | null;
	appSource: AppSource | null;
	activation: DeviceActivationState | null;
	deviceToken: string | null;

	initialize: (appSource: AppSource, adapter: DeviceAdapter) => Promise<void>;
	verifyDevice: () => Promise<void>;
	activate: (forceNew?: boolean) => Promise<DeviceActivationState | null>;
	refreshActivationStatus: () => Promise<void>;
	getToken: () => Promise<string | null>;
	cleanup: () => void;
}

// Module-level refs — not Zustand state; changes don't trigger re-renders.
let _adapter: DeviceAdapter | null = null;
let _isVerifying = false;
let _refreshInterval: ReturnType<typeof setInterval> | null = null;
let _pollInterval: ReturnType<typeof setInterval> | null = null;

const VERIFY_INTERVAL_MS = 5 * 60 * 1000;
const TOKEN_EXPIRY_BUFFER_MS = 60 * 1000;
const POLL_INTERVAL_MS = 3_000;

const useDeviceStore = create<DeviceState>()((set, get) => ({
	status: "loading",
	error: null,
	device: null,
	androidId: null,
	appSource: null,
	activation: null,
	deviceToken: null,

	initialize: async (appSource, adapter) => {
		if (_adapter) return;
		_adapter = adapter;
		set({ status: "loading", appSource, error: null });

		try {
			const androidId = await adapter.getAndroidId();
			set({ androidId });

			const stored = await adapter.authStorage.getStoredActivationState();
			if (stored) set({ activation: stored });

			await get().verifyDevice();

			// If no secret yet but activation was already approved, promote and retry.
			if (get().status === "activation_required") {
				const activation = get().activation;
				if (
					activation?.status === "approved" ||
					activation?.status === "claimed"
				) {
					await adapter.authStorage.promotePendingDeviceSecret();
					await get().verifyDevice();
				}
			}
		} catch (err) {
			const message = err instanceof Error ? err.message : "Unknown error";
			console.error(`[Device] Init failed: ${message}`);
			set({ status: "error", error: message });
			log.error(
				device.auth_failed,
				{ phase: "init", reason: message },
				err instanceof Error ? err : new Error("Unknown Error"),
			);
		}

		_refreshInterval = setInterval(
			() => void get().verifyDevice(),
			VERIFY_INTERVAL_MS,
		);
	},

	verifyDevice: async () => {
		if (_isVerifying || !_adapter) return;
		_isVerifying = true;
		try {
			const { androidId, appSource } = get();
			if (!androidId) {
				set({ status: "activation_required" });
				return;
			}

			const deviceSecret = await _adapter.authStorage.getDeviceSecret();
			if (!deviceSecret) {
				set({ status: "activation_required" });
				return;
			}

			const { token, deviceId, locationId } = await fetchDeviceToken({
				androidId,
				deviceSecret,
			});

			const new_device: DeviceRecord = {
				device_id: deviceId,
				location_id: locationId,
				android_id: androidId,
				app_source: appSource,
				active: true,
				device_type: 0,
				device_name: null,
				last_seen: null,
			};

			const wasAuthenticated = get().status === "authenticated";
			setDeviceToken(token);
			supabase.realtime.setAuth(token);
			set({
				device: new_device,
				deviceToken: token,
				status: "authenticated",
				error: null,
				activation: null,
			});
			await _adapter.authStorage.clearStoredActivationState();
			console.info(`[Device] Verified: ${deviceId}`);
			if (!wasAuthenticated)
				log.info(device.verified, { device_id: deviceId });
		} catch (err) {
			if ((err as any).status === 403) {
				// Device deactivated or not found — must re-register.
				set({ status: "activation_required", device: null, deviceToken: null });
				log.error(
					device.auth_failed,
					{
						phase: "verify_403",
						reason: err instanceof Error ? err.message : "403",
					},
					err instanceof Error ? err : undefined,
				);
				return;
			}

			// Network/server error — preserve authenticated if token is still valid.
			const currentToken = get().deviceToken;
			if (currentToken) {
				const { exp } = decodeJwtPayload(currentToken);
				if (typeof exp === "number" && exp * 1000 > Date.now()) {
					console.warn(
						"[Device] Refresh failed, token still valid — staying authenticated",
					);
					return;
				}
			}

			// Token expired + network down — auto-recovers when connectivity returns.
			set({ status: "connection_error" });
			console.warn(
				"[Device] Token expired and refresh failed — connection_error",
			);
			log.error(
				device.connection_error,
				{ reason: err instanceof Error ? err.message : "unknown" },
				err instanceof Error ? err : undefined,
			);
		} finally {
			_isVerifying = false;
		}
	},

	activate: async (forceNew = false) => {
		const { androidId, appSource, activation } = get();
		if (!androidId || !appSource || !_adapter) return null;

		if (!forceNew && activation?.status === "pending") return activation;

		const existing = await _adapter.authStorage.getDeviceSecret();
		let secret = existing;
		if (!secret || forceNew) {
			secret = generateDeviceSecret();
			await _adapter.authStorage.setPendingDeviceSecret(secret);
		}

		const deviceName = await _adapter.getDeviceName();
		const nextActivation = await createActivationRequest({
			androidId,
			appSource,
			deviceName: deviceName || null,
			deviceSecretHash: await sha256Hex(secret),
		});

		await _adapter.authStorage.setStoredActivationState(nextActivation);
		set({ activation: nextActivation });

		if (_pollInterval) clearInterval(_pollInterval);
		_pollInterval = setInterval(
			() => void get().refreshActivationStatus(),
			POLL_INTERVAL_MS,
		);

		return nextActivation;
	},

	refreshActivationStatus: async () => {
		const { activation } = get();
		if (!activation?.requestId || activation.status !== "pending") {
			if (_pollInterval) {
				clearInterval(_pollInterval);
				_pollInterval = null;
			}
			return;
		}

		try {
			const nextStatus = await getActivationStatus(activation.requestId);
			const updated = { ...activation, status: nextStatus };
			await _adapter?.authStorage.setStoredActivationState(updated);
			set({ activation: updated });

			if (nextStatus === "approved" || nextStatus === "claimed") {
				if (_pollInterval) {
					clearInterval(_pollInterval);
					_pollInterval = null;
				}
				await _adapter?.authStorage.promotePendingDeviceSecret();
				await _adapter?.authStorage.clearStoredActivationState();
				set({ activation: null });
				await get().verifyDevice();
			} else if (nextStatus === "rejected") {
				if (_pollInterval) {
					clearInterval(_pollInterval);
					_pollInterval = null;
				}
			}
		} catch (err) {
			console.warn(
				`[Device] Activation poll failed: ${err instanceof Error ? err.message : "unknown"}`,
			);
		}
	},

	getToken: async () => {
		const token = get().deviceToken;
		if (!token) {
			return get().deviceToken;
		}

		const { exp } = decodeJwtPayload(token);
		if (
			typeof exp === "number" &&
			exp * 1000 < Date.now() + TOKEN_EXPIRY_BUFFER_MS
		) {
			await get().verifyDevice();
			return get().deviceToken;
		}

		return token;
	},

	cleanup: () => {
		if (_refreshInterval) {
			clearInterval(_refreshInterval);
			_refreshInterval = null;
		}
		if (_pollInterval) {
			clearInterval(_pollInterval);
			_pollInterval = null;
		}
		setDeviceToken(null);
		supabase.realtime.setAuth(null);
		_adapter = null;
	},
}));

export default useDeviceStore;
export const useDeviceId = () =>
	useDeviceStore((state) => state.device?.device_id ?? null);
export const useDeviceStatus = () => useDeviceStore((state) => state.status);
