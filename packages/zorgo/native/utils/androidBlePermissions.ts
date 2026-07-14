import {
	Alert,
	Linking,
	Permission,
	PermissionsAndroid,
	Platform,
} from "react-native";

/**
 * Serializes Android BLE-related runtime permission requests.
 *
 * Mount and Stripe (and Star printers) all need the same permissions. Calling
 * `requestMultiple` from two places at once causes Android to resolve the
 * second call as denied **without showing a dialog** — users see errors and
 * Settings shows "Don't ask again" even though they never saw a prompt.
 */
let inFlight: Promise<boolean> | null = null;

function androidApiLevel(): number {
	const v = Platform.Version;
	return typeof v === "number" ? v : parseInt(String(v), 10);
}

function permissionListForApi(): string[] {
	// API 31+ (Android 12+): BLUETOOTH_SCAN / CONNECT / ADVERTISE are runtime
	// permissions and show system dialogs. On API 30 and below those constants
	// are not used the same way — legacy BLUETOOTH is install-time; see
	// https://developer.android.com/develop/connectivity/bluetooth/bt-permissions
	if (androidApiLevel() >= 31) {
		return [
			PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
			PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
			PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
			PermissionsAndroid.PERMISSIONS.BLUETOOTH_ADVERTISE,
		];
	}
	// Older Android: BLE discovery used location; legacy Bluetooth was not
	// gated the same way. Do not request BLUETOOTH_SCAN/CONNECT here — they
	// are not valid runtime targets on API 30 and below.
	return [PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION];
}

function showDeniedAlert(neverAskAgain: boolean) {
	Alert.alert(
		"Bluetooth permissions",
		neverAskAgain
			? "Android did not show a permission prompt (often because another request ran at the same time, or the permission was denied permanently). Open app settings and enable Nearby devices, Location, and Bluetooth for this app."
			: "This app needs location and nearby-device permissions for Bluetooth printers and card readers. You can enable them in Settings.",
		[
			{ text: "Cancel", style: "cancel" },
			{ text: "Open Settings", onPress: () => Linking.openSettings() },
		],
	);
}

/**
 * Ensures Android BLE-related permissions are granted. Safe to call from
 * multiple modules concurrently — only one system dialog sequence will run.
 */
export async function ensureAndroidBlePermissions(): Promise<boolean> {
	if (Platform.OS !== "android") {
		return true;
	}

	if (inFlight) {
		return inFlight;
	}

	inFlight = (async () => {
		try {
			const perms = permissionListForApi();

			const checks = await Promise.all(
				perms.map((p) => PermissionsAndroid.check(p as Permission)),
			);
			if (checks.every(Boolean)) {
				return true;
			}

			const results = await PermissionsAndroid.requestMultiple(perms as Permission[]);

			const neverAskAgain = perms.some(
				(p) =>
					results[p as keyof typeof results] === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN,
			);

			const allGranted = perms.every(
				(p) => results[p as keyof typeof results] === PermissionsAndroid.RESULTS.GRANTED,
			);

			if (!allGranted) {
				showDeniedAlert(neverAskAgain);
				return false;
			}

			return true;
		} catch (error) {
			console.error("[ensureAndroidBlePermissions]", error);
			return false;
		} finally {
			inFlight = null;
		}
	})();

	return inFlight;
}

let locationServicesInFlight: Promise<boolean> | null = null;

function openAndroidLocationSourceSettings(): void {
	if (Platform.OS !== "android") return;
	try {
		void Linking.sendIntent("android.settings.LOCATION_SOURCE_SETTINGS", []);
	} catch {
		void Linking.openSettings();
	}
}

type LocationProviders = {
	gps?: boolean;
	network?: boolean;
	passive?: boolean;
};

/**
 * Stripe Terminal can return USER_ERROR.LOCATION_SERVICES_DISABLED even when
 * `isLocationEnabled()` is true on some OEMs — show actionable guidance.
 */
export function showAndroidLocationSettingsGuidanceForTerminal(): void {
	if (Platform.OS !== "android") {
		return;
	}
	Alert.alert(
		"Location required for Bluetooth readers",
		"Stripe Terminal needs location services for Bluetooth discovery. Open Location settings, turn the main Location switch ON, and on this device also enable GPS or high-accuracy mode if available. Wi‑Fi and Bluetooth scanning may need to be allowed for location.",
		[
			{ text: "Cancel", style: "cancel" },
			{
				text: "Location settings",
				onPress: openAndroidLocationSourceSettings,
			},
		],
	);
}

/**
 * Stripe Terminal and BLE stack require the **device Location switch** ON on many
 * Android versions, even when ACCESS_FINE_LOCATION is already granted.
 * (Stripe: USER_ERROR.LOCATION_SERVICES_DISABLED.)
 */
export async function ensureAndroidLocationServicesEnabled(): Promise<boolean> {
	if (Platform.OS !== "android") {
		return true;
	}

	if (locationServicesInFlight) {
		return locationServicesInFlight;
	}

	locationServicesInFlight = (async () => {
		try {
			let isEnabledFlag = true;
			let providers: LocationProviders = {};
			try {
				const DeviceInfo = require("react-native-device-info") as {
					isLocationEnabled: () => Promise<boolean>;
					getAvailableLocationProviders: () => Promise<LocationProviders>;
				};
				[isEnabledFlag, providers] = await Promise.all([
					DeviceInfo.isLocationEnabled(),
					DeviceInfo.getAvailableLocationProviders().catch(
						() => ({} as LocationProviders),
					),
				]);
			} catch {
				isEnabledFlag = true;
				providers = {};
			}

			// Ignore passive-only — Stripe/BLE need GPS or network-backed location.
			const hasActiveProvider =
				Boolean(providers?.gps) || Boolean(providers?.network);
			const providersOk =
				Object.keys(providers).length === 0 || hasActiveProvider;
			const enabled = isEnabledFlag && providersOk;

			if (!enabled) {
				Alert.alert(
					"Turn on Location",
					"Android needs location services ON (not only app permission) for Bluetooth card readers and printers. Enable the main Location switch and GPS or network location if your device separates them.",
					[
						{ text: "Cancel", style: "cancel" },
						{
							text: "Location settings",
							onPress: openAndroidLocationSourceSettings,
						},
					],
				);
				return false;
			}

			return true;
		} finally {
			locationServicesInFlight = null;
		}
	})();

	return locationServicesInFlight;
}
