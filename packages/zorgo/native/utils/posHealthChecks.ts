/**
 * POS Health Check Directory
 *
 * Single source of truth for what the POS device checks on each heartbeat and
 * how to build POS-specific health signals (printer, drawer).
 *
 * Heartbeat interval : HEARTBEAT_INTERVAL_MS  (universal/deviceHealth.ts)
 * Heartbeat ownership: LogStore.startHeartbeat() ← apps/zorgo_pos/app/components/Mount.tsx
 *
 * Periodic checks (sourced here):
 *   device_verified, session_authenticated, location_selected,
 *   menu_loaded, categories_loaded, reader_connected,
 *   order_listener_active, printer_connected
 *
 * Signal checks (emitted imperatively from stores, not collected here):
 *   printer_roundtrip  ← PrinterStore (this file: buildPosSignal)
 *   drawer_open        ← PrinterStore (this file: buildPosSignal)
 *   api_reachable      ← OrderStore   (universal: buildUniversalSignal)
 *   realtime_connected ← OrderStore   (universal: buildUniversalSignal)
 *   supabase_write     ← LogStore     (universal: buildUniversalSignal)
 */

import {
	buildHealthCheckEvent,
	buildSignal,
	type BuildHealthSignalOptions,
	type DeviceHealthCheckEventContent,
	type DeviceHealthSignalEventContent,
} from "../../universal/deviceHealth";
import {
	POS_CHECKS,
	POS_SIGNALS,
	type PosCheckKey,
	type PosSignalKey,
} from "../../universal/posHealthChecks";
import DeviceStore from "../store/DeviceStore";
import PrinterStore from "../store/PrinterStore";
import SessionStore from "../store/SessionStore";
import StripeStore from "../store/StripeStore";
import LocationStore from "../../universal/store/LocationStore";
import MenuStore from "../../universal/store/MenuStore";
import OrderStore from "../../universal/store/OrderStore";

/** Build a POS-specific signal event. Used by PrinterStore. */
export function buildPosSignal(
	signalKey: PosSignalKey,
	opts: BuildHealthSignalOptions = {},
): DeviceHealthSignalEventContent {
	return buildSignal(signalKey, POS_SIGNALS[signalKey], opts);
}

/**
 * Collect all periodic health checks for the POS device.
 * Called by LogStore.startHeartbeat() every HEARTBEAT_INTERVAL_MS.
 */
export function collectPosHealthChecks(): DeviceHealthCheckEventContent[] {
	const check = (key: PosCheckKey, ok: boolean, failureReason: string) =>
		buildHealthCheckEvent(key, POS_CHECKS[key], ok, failureReason);

	return [
		check(
			"device_verified",
			DeviceStore.getState().status === "verified" && Boolean(DeviceStore.getState().device),
			"Device is not verified",
		),
		check(
			"session_authenticated",
			Boolean(SessionStore.getState().user),
			"Not authenticated",
		),
		check(
			"location_selected",
			Boolean(LocationStore.getState().selectedLocation),
			"No location selected",
		),
		check(
			"menu_loaded",
			MenuStore.getState().items.length > 0,
			"Menu not loaded",
		),
		check(
			"categories_loaded",
			MenuStore.getState().categories.length > 0,
			"Categories not loaded",
		),
		check(
			"reader_connected",
			Boolean(StripeStore.getState().connectedReader),
			"No reader connected",
		),
		check(
			"order_listener_active",
			Boolean(OrderStore.getState().channel),
			"Order listener not active",
		),
		check(
			"printer_connected",
			PrinterStore.getState().connectedPrinterIds.length > 0,
			"No printer connected",
		),
	];
}
