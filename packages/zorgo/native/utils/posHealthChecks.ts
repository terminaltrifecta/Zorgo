import type { HealthSnapshot, PosChecks } from "@zorgo/universal/log";
import DeviceStore from "@zorgo/universal/store/DeviceStore";
import { MenuStore } from "@zorgo/universal/store";
import useStripeStore from "@zorgo/native/store/StripeStore";
import PrinterStore from "@zorgo/native/store/PrinterStore";
import { OrderStore } from "@zorgo/universal/store";

export async function collectPosHeartbeatSnapshot(): Promise<HealthSnapshot> {
	const { status } = DeviceStore.getState();
	const { items, categories } = MenuStore.getState();
	const { connectedReader } = useStripeStore.getState();
	const hasPrinter = Array.from(PrinterStore.getState().printers.values()).some(
		(p) => p.info.isConnnected.value === true,
	);
	const { orderListenerSubscribeStatus } = OrderStore.getState();

	const checks: PosChecks = {
		authenticated:     { healthy: status === "authenticated" },
		menu_loaded:       { healthy: items.length > 0 && categories.length > 0 },
		reader_connected:  { healthy: connectedReader != null },
		printer_connected: { healthy: hasPrinter },
		order_listener:    { healthy: orderListenerSubscribeStatus === "SUBSCRIBED" },
		battery_healthy:   { healthy: true },
	};

	return { platform: "pos", checks };
}
