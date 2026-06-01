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

export const KDS_APP_SOURCE = "kitchen_display";

export function isKdsDevice(device: ManagedDevice): boolean {
	return device.appSource === KDS_APP_SOURCE;
}

export function formatLastSeen(value: string | null): string {
	if (!value) return "Never";
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return value;
	return date.toLocaleString(undefined, {
		month: "short",
		day: "numeric",
		hour: "numeric",
		minute: "2-digit",
	});
}

export function deviceTypeLabel(appSource: string | null): string {
	switch (appSource) {
		case "kitchen_display":
			return "Kitchen Display";
		case "pos":
			return "POS";
		case "kiosk":
			return "Kiosk";
		default:
			return appSource ?? "Unknown";
	}
}
