import { API_BASE_URL } from "@zorgo";
import supabase from "@/lib/supabase";
import type { ManagedDevice } from "../types";

export async function getAccessToken(): Promise<string> {
	const {
		data: { session },
	} = await supabase.auth.getSession();
	const token = session?.access_token;
	if (!token) throw new Error("You are not authenticated");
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

export function normalizeActivationCode(value: string): string {
	return value.replace(/\s+/g, "").toUpperCase();
}

export async function deactivateDevice(deviceId: number): Promise<void> {
	const token = await getAccessToken();
	const response = await fetch(
		`${API_BASE_URL}/device-auth/devices/${deviceId}/deactivate`,
		{
			method: "POST",
			headers: { Authorization: `Bearer ${token}` },
		},
	);
	const body = await response.json().catch(() => ({}));
	if (!response.ok) {
		throw new Error(body.error ?? "Failed to remove device");
	}
}
