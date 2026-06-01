// Pure device pairing protocol + storage keys. Zero platform deps.
//
// Storage helpers: packages/zorgo/universal/utils/deviceAuthStorage.ts
// Native adapter: packages/zorgo/native/utils/deviceAuth.ts (expo-secure-store)
// KDS adapter: apps/zorgo_kds/lib/deviceAuth.ts (Tauri plugin-store)
//
// Flow: createActivationRequest -> poll getActivationStatus -> fetchDeviceCredentials -> signInWithPassword.

import { API_BASE_URL } from "../constants";
import type { AppSource } from "../interfaces";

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

export interface DeviceCredentialsResponse {
	email: string;
	password: string;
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

function rightRotate(value: number, amount: number): number {
	return (value >>> amount) | (value << (32 - amount));
}

// Pure-JS SHA-256 -> matches server's hashDeviceSecret. No crypto.subtle so it
// runs identically in RN, Tauri WebView, and Node test contexts.
export async function sha256Hex(value: string): Promise<string> {
	const primes = [
		1116352408, 1899447441, 3049323471, 3921009573, 961987163,
		1508970993, 2453635748, 2870763221, 3624381080, 310598401,
		607225278, 1426881987, 1925078388, 2162078206, 2614888103,
		3248222580, 3835390401, 4022224774, 264347078, 604807628,
		770255983, 1249150122, 1555081692, 1996064986, 2554220882,
		2821834349, 2952996808, 3210313671, 3336571891, 3584528711,
		113926993, 338241895, 666307205, 773529912, 1294757372,
		1396182291, 1695183700, 1986661051, 2177026350, 2456956037,
		2730485921, 2820302411, 3259730800, 3345764771, 3516065817,
		3600352804, 4094571909, 275423344, 430227734, 506948616,
		659060556, 883997877, 958139571, 1322822218, 1537002063,
		1747873779, 1955562222, 2024104815, 2227730452, 2361852424,
		2428436474, 2756734187, 3204031479, 3329325298,
	];
	const hash = [
		1779033703, 3144134277, 1013904242, 2773480762,
		1359893119, 2600822924, 528734635, 1541459225,
	];

	const message = Array.from(new TextEncoder().encode(value));
	const bitLength = message.length * 8;
	message.push(0x80);
	while ((message.length % 64) !== 56) message.push(0);

	const high = Math.floor(bitLength / 0x100000000);
	const low = bitLength >>> 0;
	message.push(
		(high >>> 24) & 0xff, (high >>> 16) & 0xff, (high >>> 8) & 0xff, high & 0xff,
		(low >>> 24) & 0xff, (low >>> 16) & 0xff, (low >>> 8) & 0xff, low & 0xff,
	);

	for (let i = 0; i < message.length; i += 64) {
		const words = new Array<number>(64);
		for (let j = 0; j < 16; j += 1) {
			const o = i + j * 4;
			words[j] = (message[o] << 24) | (message[o + 1] << 16) | (message[o + 2] << 8) | message[o + 3];
		}
		for (let j = 16; j < 64; j += 1) {
			const s0 = rightRotate(words[j - 15], 7) ^ rightRotate(words[j - 15], 18) ^ (words[j - 15] >>> 3);
			const s1 = rightRotate(words[j - 2], 17) ^ rightRotate(words[j - 2], 19) ^ (words[j - 2] >>> 10);
			words[j] = (words[j - 16] + s0 + words[j - 7] + s1) >>> 0;
		}

		let [a, b, c, d, e, f, g, h] = hash;
		for (let j = 0; j < 64; j += 1) {
			const S1 = rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25);
			const ch = (e & f) ^ (~e & g);
			const t1 = (h + S1 + ch + primes[j] + words[j]) >>> 0;
			const S0 = rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22);
			const maj = (a & b) ^ (a & c) ^ (b & c);
			const t2 = (S0 + maj) >>> 0;
			h = g; g = f; f = e; e = (d + t1) >>> 0;
			d = c; c = b; b = a; a = (t1 + t2) >>> 0;
		}
		hash[0] = (hash[0] + a) >>> 0; hash[1] = (hash[1] + b) >>> 0;
		hash[2] = (hash[2] + c) >>> 0; hash[3] = (hash[3] + d) >>> 0;
		hash[4] = (hash[4] + e) >>> 0; hash[5] = (hash[5] + f) >>> 0;
		hash[6] = (hash[6] + g) >>> 0; hash[7] = (hash[7] + h) >>> 0;
	}

	return hash.map((part) => part.toString(16).padStart(8, "0")).join("");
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

// POST /device-auth/credentials -> server validates secret hash, returns Supabase login creds.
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
