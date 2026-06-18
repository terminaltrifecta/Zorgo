// Device-credential session resolution shared by POS (SessionStore) and KDS (kdsDeviceStore).
// State mutations, telemetry, and logging stay in each store via the injected authenticateDevice
// callback and the optional hooks below.

import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { DeviceRecord } from "../interfaces";

// True when the signed-in user is the Supabase account bound to this device.
export function isCurrentDeviceUser(
	user: User | null,
	device?: DeviceRecord | null,
): boolean {
	if (!user || !device) return false;
	return String(user.user_metadata?.device_id ?? "") === String(device.device_id);
}

export type DeviceSessionResult =
	| { status: "recovered"; user: User }
	| { status: "reauthenticated" }
	| { status: "unauthenticated" };

// Recover an existing session that matches this device, otherwise discard a foreign session and
// re-authenticate from the stored device secret. Returns the outcome for the caller to apply.
export async function resolveDeviceCredentialSession(opts: {
	supabase: SupabaseClient;
	device?: DeviceRecord | null;
	authenticateDevice: (device: DeviceRecord) => Promise<void>;
	onSessionError?: (error: Error) => void;
	onReauthError?: (error: unknown) => void;
}): Promise<DeviceSessionResult> {
	const { supabase, device, authenticateDevice } = opts;

	const { data, error } = await supabase.auth.getSession();
	if (error) opts.onSessionError?.(error);
	const user = error ? null : data.session?.user ?? null;

	if (user && isCurrentDeviceUser(user, device)) {
		return { status: "recovered", user };
	}
	if (user) {
		await supabase.auth.signOut({ scope: "local" });
	}
	if (device?.active) {
		try {
			await authenticateDevice(device);
			return { status: "reauthenticated" };
		} catch (reauthError) {
			opts.onReauthError?.(reauthError);
		}
	}
	return { status: "unauthenticated" };
}
