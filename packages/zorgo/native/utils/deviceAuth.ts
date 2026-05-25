import * as SecureStore from "expo-secure-store";
import { API_BASE_URL } from "../../universal/constants";
import type { AppSource } from "../../universal/interfaces";

const DEVICE_SECRET_KEY = "zorgo.device_secret";
const PENDING_DEVICE_SECRET_KEY = "zorgo.pending_device_secret";
const DEVICE_ACTIVATION_KEY = "zorgo.device_activation";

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

export async function getDeviceSecret(): Promise<string | null> {
	return SecureStore.getItemAsync(DEVICE_SECRET_KEY);
}

export async function setDeviceSecret(secret: string): Promise<void> {
	await SecureStore.setItemAsync(DEVICE_SECRET_KEY, secret);
}

export async function deleteDeviceSecret(): Promise<void> {
	await SecureStore.deleteItemAsync(DEVICE_SECRET_KEY);
}

export async function getPendingDeviceSecret(): Promise<string | null> {
	return SecureStore.getItemAsync(PENDING_DEVICE_SECRET_KEY);
}

export async function setPendingDeviceSecret(secret: string): Promise<void> {
	await SecureStore.setItemAsync(PENDING_DEVICE_SECRET_KEY, secret);
}

export async function clearPendingDeviceSecret(): Promise<void> {
	await SecureStore.deleteItemAsync(PENDING_DEVICE_SECRET_KEY);
}

export async function promotePendingDeviceSecret(): Promise<void> {
	const pendingSecret = await getPendingDeviceSecret();
	if (!pendingSecret) {
		return;
	}

	await setDeviceSecret(pendingSecret);
	await clearPendingDeviceSecret();
}

export async function getStoredActivationState(): Promise<DeviceActivationState | null> {
	const raw = await SecureStore.getItemAsync(DEVICE_ACTIVATION_KEY);
	if (!raw) {
		return null;
	}

	try {
		return JSON.parse(raw) as DeviceActivationState;
	} catch {
		await SecureStore.deleteItemAsync(DEVICE_ACTIVATION_KEY);
		return null;
	}
}

export async function setStoredActivationState(
	state: DeviceActivationState,
): Promise<void> {
	await SecureStore.setItemAsync(DEVICE_ACTIVATION_KEY, JSON.stringify(state));
}

export async function clearStoredActivationState(): Promise<void> {
	await SecureStore.deleteItemAsync(DEVICE_ACTIVATION_KEY);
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

	while ((message.length % 64) !== 56) {
		message.push(0);
	}

	const high = Math.floor(bitLength / 0x100000000);
	const low = bitLength >>> 0;
	message.push(
		(high >>> 24) & 0xff,
		(high >>> 16) & 0xff,
		(high >>> 8) & 0xff,
		high & 0xff,
		(low >>> 24) & 0xff,
		(low >>> 16) & 0xff,
		(low >>> 8) & 0xff,
		low & 0xff,
	);

	for (let i = 0; i < message.length; i += 64) {
		const words = new Array<number>(64);

		for (let j = 0; j < 16; j += 1) {
			const offset = i + j * 4;
			words[j] =
				(message[offset] << 24) |
				(message[offset + 1] << 16) |
				(message[offset + 2] << 8) |
				message[offset + 3];
		}

		for (let j = 16; j < 64; j += 1) {
			const s0 =
				rightRotate(words[j - 15], 7) ^
				rightRotate(words[j - 15], 18) ^
				(words[j - 15] >>> 3);
			const s1 =
				rightRotate(words[j - 2], 17) ^
				rightRotate(words[j - 2], 19) ^
				(words[j - 2] >>> 10);
			words[j] = (words[j - 16] + s0 + words[j - 7] + s1) >>> 0;
		}

		let [a, b, c, d, e, f, g, h] = hash;

		for (let j = 0; j < 64; j += 1) {
			const s1 =
				rightRotate(e, 6) ^
				rightRotate(e, 11) ^
				rightRotate(e, 25);
			const ch = (e & f) ^ (~e & g);
			const temp1 = (h + s1 + ch + primes[j] + words[j]) >>> 0;
			const s0 =
				rightRotate(a, 2) ^
				rightRotate(a, 13) ^
				rightRotate(a, 22);
			const maj = (a & b) ^ (a & c) ^ (b & c);
			const temp2 = (s0 + maj) >>> 0;

			h = g;
			g = f;
			f = e;
			e = (d + temp1) >>> 0;
			d = c;
			c = b;
			b = a;
			a = (temp1 + temp2) >>> 0;
		}

		hash[0] = (hash[0] + a) >>> 0;
		hash[1] = (hash[1] + b) >>> 0;
		hash[2] = (hash[2] + c) >>> 0;
		hash[3] = (hash[3] + d) >>> 0;
		hash[4] = (hash[4] + e) >>> 0;
		hash[5] = (hash[5] + f) >>> 0;
		hash[6] = (hash[6] + g) >>> 0;
		hash[7] = (hash[7] + h) >>> 0;
	}

	return hash.map((part) => part.toString(16).padStart(8, "0")).join("");
}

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
	if (!response.ok) {
		throw new Error(body.error ?? "Failed to create activation request");
	}

	return {
		requestId: body.requestId,
		activationCode: body.activationCode,
		expiresAt: body.expiresAt,
		status: "pending",
	};
}

export async function getActivationStatus(
	requestId: string,
): Promise<DeviceActivationStatus> {
	const response = await fetch(
		`${API_BASE_URL}/device-auth/activate/status/${requestId}`,
	);
	const body = await response.json();

	if (!response.ok) {
		throw new Error(body.error ?? "Failed to get activation status");
	}

	return body.status as DeviceActivationStatus;
}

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
	console.log("fetchDeviceCredentials body", body);
	if (!response.ok) {
		throw new Error(body.error ?? "Failed to fetch device credentials");
	}

	return body as DeviceCredentialsResponse;
}
