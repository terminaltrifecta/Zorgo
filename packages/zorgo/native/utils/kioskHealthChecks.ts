import type { HealthSnapshot, KioskChecks } from "@zorgo/universal/log";
import DeviceStore from "@zorgo/universal/store/DeviceStore";
import { MenuStore } from "@zorgo/universal/store";
import useStripeStore from "@zorgo/native/store/StripeStore";

export async function collectKioskHeartbeatSnapshot(): Promise<HealthSnapshot> {
	const { status } = DeviceStore.getState();
	const { items, categories } = MenuStore.getState();
	const { connectedReader } = useStripeStore.getState();

	const checks: KioskChecks = {
		authenticated:    { healthy: status === "authenticated" },
		menu_loaded:      { healthy: items.length > 0 && categories.length > 0 },
		reader_connected: { healthy: connectedReader != null },
		battery_healthy:  { healthy: true },
	};

	return { platform: "kiosk", checks };
}
