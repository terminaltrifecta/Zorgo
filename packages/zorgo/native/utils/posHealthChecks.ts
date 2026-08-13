import DeviceInfo from "react-native-device-info";
import type { HealthSnapshot, PosChecks } from "../../universal/log";
import DeviceStore from "../../universal/store/DeviceStore";
import { MenuStore } from "../../universal/store";
import useStripeStore from "../../native/store/StripeStore";
import PrinterStore from "../../native/store/PrinterStore";
import { OrderStore } from "../../universal/store";

// Asks each cached-connected printer for its real device status (a non-printing SDK
// status query — see Printer.getDeviceStatus()) instead of trusting the cached
// isConnnected flag. A printer that fails this real check is marked disconnected in
// PrinterStore, the same shape used when a print job fails (see queue.ts's complete()),
// so this becomes the ground-truth signal for both this heartbeat and, later, a
// POS-facing indicator.
export async function checkPrinterConnected(): Promise<boolean> {
	const connectedPrinters = Array.from(PrinterStore.getState().printers.values()).filter(
		(p) => p.info.isConnnected.value === true,
	);

	const results = await Promise.all(
		connectedPrinters.map(async (printer) => {
			const result = await printer.getDeviceStatus();
			if (!result.success) {
				console.error(
					`[posHealthChecks] printer ${printer.id} failed real device-status check`,
					result.error,
				);
				PrinterStore.getState().updatePrinter(printer.id, {
					isConnnected: { name: "isConnnected", type: "boolean", value: false },
					status: { name: "status", type: "readonly", value: "disconnected" },
				});
				void PrinterStore.getState().processor.triggerReconcile();
				return false;
			}
			return true;
		}),
	);

	void PrinterStore.getState().processor.processNext();
	return results.some(Boolean);
}

export async function collectPosHealth(): Promise<HealthSnapshot> {
	const { status } = DeviceStore.getState();
	const { items, categories } = MenuStore.getState();
	// connectedReader is mirrored straight from the SDK's own state by stripeContext, so this
	// is the SDK's answer — no separate hardware query to go stale against it.
	const hasReader = useStripeStore.getState().connectedReader != null;
	const hasPrinter = await checkPrinterConnected();
	const { orderListenerSubscribeStatus, location_id } = OrderStore.getState();
	const batteryLevel = await DeviceInfo.getBatteryLevel(); // 0–1, or -1 if unavailable

	const checks: PosChecks = {
		authenticated: { healthy: status === "authenticated" },
		menu_loaded: { healthy: items.length > 0 && categories.length > 0 },
		reader_connected: { healthy: hasReader },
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
