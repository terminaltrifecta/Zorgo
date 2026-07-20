// Device pairing protocol — shared by POS (native adapter) and KDS (Tauri adapter).
//
// Platform adapters (import from here, never duplicate):
//   packages/zorgo/native/utils/deviceAuth.ts  → Expo SecureStore
//   apps/zorgo_kds/lib/deviceAuth.ts           → Tauri plugin-store
//
// Storage key layout: packages/zorgo/universal/utils/deviceAuthStorage.ts
// Flow: createActivationRequest → poll getActivationStatus → fetchDeviceCredentials → signInWithPassword

import { API_BASE_URL } from "../constants";
import type { AppSource } from "../interfaces";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";

// Storage keys are shared across hosts so an activation persists across native/web swaps.
export const DEVICE_SECRET_KEY = "zorgo.device_secret";
export const PENDING_DEVICE_SECRET_KEY = "zorgo.pending_device_secret";
export const DEVICE_ACTIVATION_KEY = "zorgo.device_activation";

export type DeviceActivationStatus =
	| "idle"
	| "pending"
	| "approved"
	| "rejected"
	| "claimed";

export interface DeviceActivationState {
	requestId: string;
	activationCode: string;
	expiresAt: string;
	status: DeviceActivationStatus;
}

/** @deprecated Use DeviceTokenResponse and fetchDeviceToken instead */
export interface DeviceCredentialsResponse {
	email: string;
	password: string;
	deviceId: number;
	locationId: number;
}

export interface DeviceTokenResponse {
	token: string;
	refreshToken: string;
	deviceId: number;
	locationId: number;
}

export function generateDeviceSecret(): string {
	if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
		return `${crypto.randomUUID()}${crypto.randomUUID()}`;
	}
	const chunk = () => Math.random().toString(36).slice(2);
	return `${chunk()}${chunk()}${Date.now().toString(36)}`;
}

// SHA-256 hex — must match server hashDeviceSecret (Node crypto.createHash).
// Single client implementation in @noble/hashes; POS and KDS both call this export.
export async function sha256Hex(value: string): Promise<string> {
	return bytesToHex(sha256(new TextEncoder().encode(value)));
}

// POST /device-auth/activate/request -> staff approves the returned activation code from ztech.
export async function createActivationRequest(input: {
	androidId: string;
	appSource: AppSource;
	deviceName?: string | null;
	deviceSecretHash: string;
}): Promise<DeviceActivationState> {
	const response = await fetch(`${API_BASE_URL}/device-auth/activate/request`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(input),
	});
	const body = await response.json();
	if (!response.ok) throw new Error(body.error ?? "Failed to create activation request");
	return {
		requestId: body.requestId,
		activationCode: body.activationCode,
		expiresAt: body.expiresAt,
		status: "pending",
	};
}

// GET /device-auth/activate/status/:id -> "pending" | "approved" | "rejected" | "claimed".
export async function getActivationStatus(requestId: string): Promise<DeviceActivationStatus> {
	const response = await fetch(`${API_BASE_URL}/device-auth/activate/status/${requestId}`);
	const body = await response.json();
	if (!response.ok) throw new Error(body.error ?? "Failed to get activation status");
	return body.status as DeviceActivationStatus;
}

// POST /auth/device-token -> gateway validates secret hash, returns signed JWT.
export async function fetchDeviceToken(input: {
	androidId: string;
	deviceSecret: string;
}): Promise<DeviceTokenResponse> {
	const response = await fetch(`${API_BASE_URL}/auth/device-token`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(input),
	});
	const body = await response.json();
	if (!response.ok) {
		const err = new Error(body.error ?? "Failed to fetch device token");
		(err as any).status = response.status;
		throw err;
	}
	return body as DeviceTokenResponse;
}

// POST /auth/refresh-device-token -> rotate access + refresh tokens without re-submitting device secret.
export async function fetchRefreshDeviceToken(input: {
	refreshToken: string;
}): Promise<{ token: string; refreshToken: string }> {
	const response = await fetch(`${API_BASE_URL}/auth/refresh-device-token`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(input),
	});
	const body = await response.json();
	if (!response.ok) throw new Error(body.error ?? "Failed to refresh device token");
	return body as { token: string; refreshToken: string };
}

/**
 * Decodes a JWT payload without verification.
 * jose cannot be used here — it resolves to a Node.js bundle that imports `node:buffer`,
 * which doesn't exist in the React Native (Hermes/JSC) runtime.
 */
export function decodeJwtPayload(token: string): Record<string, any> {
	try {
		const b64 = (token.split(".")[1] ?? "").replace(/-/g, "+").replace(/_/g, "/");
		return JSON.parse(atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, "=")));
	} catch {
		return {};
	}
}

/** @deprecated Use fetchDeviceToken instead */
export async function fetchDeviceCredentials(input: {
	androidId: string;
	deviceSecret: string;
}): Promise<DeviceCredentialsResponse> {
	const response = await fetch(`${API_BASE_URL}/device-auth/credentials`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(input),
	});
	const body = await response.json();
	if (!response.ok) throw new Error(body.error ?? "Failed to fetch device credentials");
	return body as DeviceCredentialsResponse;
}
