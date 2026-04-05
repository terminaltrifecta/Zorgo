import DeviceStore from "../store/DeviceStore";
import PrinterStore from "../store/PrinterStore";
import SessionStore from "../store/SessionStore";
import StripeStore from "../store/StripeStore";
import { evaluatePosDeviceHealthSnapshot } from "../../universal/deviceHealth";
import MenuStore from "../../universal/store/MenuStore";
import LocationStore from "../../universal/store/LocationStore";
import OrderStore from "../../universal/store/OrderStore";

export function checkKioskHealth(): string {
	if (!SessionStore.getState().user) return "Not authenticated";
	if (!LocationStore.getState().selectedLocation) return "No location selected";
	if (!MenuStore.getState().items.length) return "Menu not loaded";
	if (!MenuStore.getState().categories.length) return "Categories not loaded";
	if (!StripeStore.getState().connectedReader) return "No reader connected";
	return "healthy";
};

export function checkPosHealth(): string {
	if (!SessionStore.getState().user) return "Not authenticated";
	if (!LocationStore.getState().selectedLocation) return "No location selected";
	if (!MenuStore.getState().items.length) return "Menu not loaded";
	if (!MenuStore.getState().categories.length) return "Categories not loaded";
	if (!StripeStore.getState().connectedReader) return "No reader connected";
	if (!OrderStore.getState().channel) return "Order listener not active";
	return "healthy";
};

export function collectPosHealthChecks() {
	const deviceState = DeviceStore.getState();
	const printerState = PrinterStore.getState();

	const snapshot = {
		deviceVerified:
			deviceState.status === "verified" && Boolean(deviceState.device),
		authenticated: Boolean(SessionStore.getState().user),
		locationSelected: Boolean(LocationStore.getState().selectedLocation),
		menuLoaded: MenuStore.getState().items.length > 0,
		categoriesLoaded: MenuStore.getState().categories.length > 0,
		readerConnected: Boolean(StripeStore.getState().connectedReader),
		orderListenerActive: Boolean(OrderStore.getState().channel),
		printerConnected: printerState.connectedPrinterIds.length > 0,
	};

	console.log("[DeviceHealth] collectPosHealthChecks snapshot:", snapshot);

	const checks = evaluatePosDeviceHealthSnapshot(snapshot);

	console.log(
		"[DeviceHealth] collectPosHealthChecks result:",
		checks.map((check) => ({
			checkKey: check.check_key,
			status: check.status,
			failureReason: check.failure_reason ?? null,
		})),
	);

	return checks;
}
