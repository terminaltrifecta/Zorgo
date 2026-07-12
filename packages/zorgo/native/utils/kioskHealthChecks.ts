import type { HealthSnapshot, KioskChecks } from "../../universal/log";
import DeviceStore from "../../universal/store/DeviceStore";
import { MenuStore } from "../../universal/store";
import useStripeStore from "../store/StripeStore";
import DeviceInfo from "react-native-device-info";

export async function collectKioskHealth(): Promise<HealthSnapshot> {
	const { status } = DeviceStore.getState();
	const { items, categories } = MenuStore.getState();
	const { connectedReader } = useStripeStore.getState();
	const batteryLevel = await DeviceInfo.getBatteryLevel(); // 0–1, or -1 if unavailable

	const checks: KioskChecks = {
		authenticated:    { healthy: status === "authenticated" },
		menu_loaded:      { healthy: items.length > 0 && categories.length > 0 },
		reader_connected: { healthy: connectedReader != null },
		battery_healthy: {
			healthy: batteryLevel < 0 || batteryLevel > 0.2,
			...(batteryLevel >= 0 && { detail: { percentage: Math.round(batteryLevel * 100) } }),
		},
	};

	return { platform: "kiosk", checks };
}
