/**
 * Kiosk Health Check Directory
 *
 * Subset of POS checks relevant to kiosk devices.
 * Omitted vs POS:
 *   - order_listener_active  (kiosk has no realtime order channel)
 *   - printer_connected      (kiosk has no receipt printer)
 *
 * Heartbeat interval : HEARTBEAT_INTERVAL_MS  (universal/deviceHealth.ts)
 * Heartbeat ownership: LogStore.startHeartbeat() ← apps/zorgo_kiosk/components/Mount.tsx
 */

import {
	buildHealthCheckEvent,
	type DeviceHealthCheckEventContent,
} from "../../universal/deviceHealth";
import { POS_CHECKS, type PosCheckKey } from "../../universal/posHealthChecks";
import DeviceStore from "../store/DeviceStore";
import SessionStore from "../store/SessionStore";
import StripeStore from "../store/StripeStore";
import LocationStore from "../../universal/store/LocationStore";
import MenuStore from "../../universal/store/MenuStore";

/**
 * Collect all periodic health checks for the kiosk device.
 * Called by LogStore.startHeartbeat() every HEARTBEAT_INTERVAL_MS.
 */
export function collectKioskHealthChecks(): DeviceHealthCheckEventContent[] {
	const check = (key: PosCheckKey, ok: boolean, failureReason: string) =>
		buildHealthCheckEvent(key, POS_CHECKS[key], ok, failureReason);

	return [
		check(
			"device_verified",
			DeviceStore.getState().status === "authenticated" && Boolean(DeviceStore.getState().device),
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
	];
}
