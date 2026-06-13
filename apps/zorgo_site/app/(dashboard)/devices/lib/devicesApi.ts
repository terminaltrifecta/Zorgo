import { API_BASE_URL, supabase } from "@zorgo";
import type { ManagedDevice } from "../components/DeviceRow";

export async function getAccessToken(): Promise<string> {
	const {
		data: { session },
	} = await supabase.auth.getSession();
	const token = session?.access_token;

	if (!token) {
		throw new Error("You are not authenticated");
	}

	return token;
}

export async function fetchManagedDevices(): Promise<ManagedDevice[]> {
	const token = await getAccessToken();
	const response = await fetch(`${API_BASE_URL}/device-auth/devices`, {
		headers: { Authorization: `Bearer ${token}` },
	});
	const body = await response.json().catch(() => ({}));

	if (!response.ok) {
		throw new Error(body.error ?? `Failed to load devices (${response.status})`);
	}

	return (body.devices ?? []) as ManagedDevice[];
}

export async function deleteManagedDevice(deviceId: number): Promise<void> {
	const token = await getAccessToken();
	const response = await fetch(`${API_BASE_URL}/device-auth/devices/${deviceId}`, {
		method: "DELETE",
		headers: { Authorization: `Bearer ${token}` },
	});
	const body = await response.json().catch(() => ({}));

	if (!response.ok) {
		throw new Error(body.error ?? `Failed to delete device (${response.status})`);
	}
}
