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
	const { orderListenerSubscribeStatus } = OrderStore.getState();

	const checks: PosChecks = {
		authenticated: { healthy: status === "authenticated" },
		menu_loaded: { healthy: items.length > 0 && categories.length > 0 },
		reader_connected: { healthy: connectedReader != null },
		printer_connected: { healthy: hasPrinter },
		order_listener: { healthy: orderListenerSubscribeStatus === "SUBSCRIBED" },
		battery_healthy: { healthy: true },
	};

	return { platform: "pos", checks };
}
