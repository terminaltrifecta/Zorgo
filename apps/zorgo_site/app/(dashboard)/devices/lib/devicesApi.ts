import { apiFetch } from "@zorgo/universal/utils/api";
import type { ManagedDevice } from "../components/DeviceRow";

export type PendingActivation = {
	requestId: string;
	activationCode: string;
	deviceName: string | null;
	appSource: string | null;
	expiresAt: string;
};

export async function fetchManagedDevices(): Promise<ManagedDevice[]> {
	const response = await apiFetch("/device-auth/devices");
	const body = await response.json().catch(() => ({}));

	if (!response.ok) {
		throw new Error(body.error ?? `Failed to load devices (${response.status})`);
	}

	return (body.devices ?? []) as ManagedDevice[];
}

export async function fetchPendingActivations(): Promise<PendingActivation[]> {
	const response = await apiFetch("/device-auth/activate/pending");
	const body = await response.json().catch(() => ({}));

	if (!response.ok) {
		throw new Error(body.error ?? `Failed to load pending activations (${response.status})`);
	}

	return ((body.pending ?? []) as Array<{
		request_id: string;
		activation_code: string;
		device_name: string | null;
		app_source: string | null;
		expires_at: string;
	}>).map((r) => ({
		requestId: r.request_id,
		activationCode: r.activation_code,
		deviceName: r.device_name,
		appSource: r.app_source,
		expiresAt: r.expires_at,
	}));
}

export async function deleteManagedDevice(deviceId: number): Promise<void> {
	const response = await apiFetch(`/device-auth/devices/${deviceId}`, {
		method: "DELETE",
	});
	const body = await response.json().catch(() => ({}));

	if (!response.ok) {
		throw new Error(body.error ?? `Failed to delete device (${response.status})`);
	}
}
