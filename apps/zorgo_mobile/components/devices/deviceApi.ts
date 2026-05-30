import { API_BASE_URL } from "@zorgo/universal/constants";
import {
    getAccessToken,
    type ManagedDevice,
} from "@/components/devices/deviceTypes";

export async function fetchManagedDevices(): Promise<ManagedDevice[]> {
    const token = await getAccessToken();
    const response = await fetch(`${API_BASE_URL}/device-auth/devices`, {
        headers: {
            Authorization: `Bearer ${token}`,
        },
    });
    const body = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(
            body.error ?? `Failed to load devices (${response.status})`,
        );
    }

    return (body.devices ?? []) as ManagedDevice[];
}

export async function grantDeviceAccess(
    deviceId: number,
    locationId: number,
): Promise<void> {
    const token = await getAccessToken();
    const response = await fetch(
        `${API_BASE_URL}/device-auth/devices/${deviceId}/access`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ locationId }),
        },
    );
    const body = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(body.error ?? `Grant failed (${response.status})`);
    }
}

export async function approveDeviceActivation(
    activationCode: string,
    locationId: number,
): Promise<void> {
    const token = await getAccessToken();
    const response = await fetch(
        `${API_BASE_URL}/device-auth/activate/approve`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ activationCode, locationId }),
        },
    );
    const body = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(body.error ?? `Approval failed (${response.status})`);
    }
}

export async function revokeDeviceAccess(
    deviceId: number,
    locationId: number,
): Promise<void> {
    const token = await getAccessToken();
    const response = await fetch(
        `${API_BASE_URL}/device-auth/devices/${deviceId}/access/${locationId}`,
        {
            method: "DELETE",
            headers: {
                Authorization: `Bearer ${token}`,
            },
        },
    );
    const body = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(body.error ?? `Revoke failed (${response.status})`);
    }
}
