import { supabase } from "@zorgo/native/utils/supabase";

export type ManagedLocation = {
    location_id: number;
    franchise_id: number;
    name: string;
};

export type ManagedDevice = {
    deviceId: number;
    deviceName: string | null;
    active: boolean;
    androidId: string;
    lastSeen: string | null;
    appSource: string | null;
    authUserId: string | null;
    homeLocation: ManagedLocation | null;
    accessLocations: ManagedLocation[];
};

export function formatLastSeen(value: string | null): string {
    if (!value) {
        return "Never reported";
    }

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
        return value;
    }

    return date.toLocaleString();
}

export function normalizeActivationCode(value: string): string {
    return value.replace(/\s+/g, "").toUpperCase();
}

export function formatAppSource(value: string | null): string {
    if (!value) {
        return "Unknown";
    }
    return value.toUpperCase();
}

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
