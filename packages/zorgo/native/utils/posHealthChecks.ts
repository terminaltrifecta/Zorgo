import DeviceInfo from "react-native-device-info";
import type { HealthSnapshot, PosChecks } from "../../universal/log";
import DeviceStore from "../../universal/store/DeviceStore";
import { MenuStore } from "../../universal/store";
import useStripeStore from "../../native/store/StripeStore";
import PrinterStore from "../../native/store/PrinterStore";
import { OrderStore } from "../../universal/store";

export async function collectPosHealth(): Promise<HealthSnapshot> {
	const { status } = DeviceStore.getState();
	const { items, categories } = MenuStore.getState();
	const { connectedReader } = useStripeStore.getState();
	const hasPrinter = Array.from(PrinterStore.getState().printers.values()).some(
		(p) => p.info.isConnnected.value === true,
	);
	const { orderListenerSubscribeStatus, location_id } = OrderStore.getState();
	const batteryLevel = await DeviceInfo.getBatteryLevel(); // 0–1, or -1 if unavailable

	const checks: PosChecks = {
		authenticated: { healthy: status === "authenticated" },
		menu_loaded: { healthy: items.length > 0 && categories.length > 0 },
		reader_connected: { healthy: connectedReader != null },
		printer_connected: { healthy: hasPrinter },
		// ponytail: null location_id means start() hasn't been called yet — not a listener failure
		order_listener: { healthy: location_id == null || orderListenerSubscribeStatus === "SUBSCRIBED" },
		battery_healthy: {
			healthy: batteryLevel < 0 || batteryLevel > 0.2,
			...(batteryLevel >= 0 && { detail: { percentage: Math.round(batteryLevel * 100) } }),
		},
	};

	return { platform: "pos", checks };
}
