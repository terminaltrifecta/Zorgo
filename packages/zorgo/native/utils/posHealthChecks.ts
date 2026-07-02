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
import type { HeartbeatCollectionResult } from "../../universal/store/LogStore";
import {
	POS_CHECKS,
	POS_SIGNALS,
	type PosCheckKey,
	type PosSignalKey,
} from "../../universal/posHealthChecks";
import NetInfo from "@react-native-community/netinfo";
import { supabase } from "../../universal/utils/supabase";
import { DeviceStore } from "../../universal/store";
import PrinterStore from "../store/PrinterStore";
import SessionStore from "../store/SessionStore";
import StripeStore from "../store/StripeStore";
import LocationStore from "../../universal/store/LocationStore";
import MenuStore from "../../universal/store/MenuStore";
import OrderStore from "../../universal/store/OrderStore";
import { API_BASE_URL } from "../../universal/constants";

function getConnectedPrinterCount(): number {
	return Array.from(PrinterStore.getState().printers.values()).filter(
		(printer) => printer.info.isConnnected.value,
	).length;
}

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
 *
 * @param sessionValid - pre-fetched live session validity (from collectPosHeartbeatSnapshot)
 */
export function collectPosHealthChecks(sessionValid: boolean): DeviceHealthCheckEventContent[] {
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
			sessionValid,
			sessionValid ? "Not authenticated" : "Session absent or access token expired",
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
			getConnectedPrinterCount() > 0,
			"No printer connected",
		),
	];
}

async function probeUrl(url: string): Promise<boolean> {
	try {
		const response = await fetch(url, {
			method: "GET",
		});
		return response.ok;
	} catch {
		return false;
	}
}

export async function collectPosHeartbeatSnapshot(): Promise<HeartbeatCollectionResult> {
	const [netState, sessionResult] = await Promise.all([
		NetInfo.fetch(),
		supabase.auth.getSession(),
	]);

	const wifi = Boolean(netState.isConnected);
	const bluetooth =
		Boolean(StripeStore.getState().connectedReader) ||
		getConnectedPrinterCount() > 0;
	const internet = wifi
		? await probeUrl("https://connectivitycheck.gstatic.com/generate_204")
		: false;
	const api = wifi ? await probeUrl(`${API_BASE_URL}/health`) : false;

	const liveSession = sessionResult.data?.session ?? null;
	const nowSecs = Math.floor(Date.now() / 1000);
	const sessionValid =
		liveSession != null &&
		(liveSession.expires_at == null || liveSession.expires_at > nowSecs);

	return {
		healthChecks: collectPosHealthChecks(sessionValid),
		connectivityStatus: {
			wifi,
			internet,
			bluetooth,
			api,
		},
		diagnosticContext: {
			reader_connected: Boolean(StripeStore.getState().connectedReader),
			printer_count: getConnectedPrinterCount(),
			location_id: LocationStore.getState().selectedLocation?.location_id ?? null,
			order_listener_active: Boolean(OrderStore.getState().channel),
			session_authenticated: sessionValid,
			session_expires_at: liveSession?.expires_at ?? null,
			device_verified: DeviceStore.getState().status === "authenticated",
		},
	};
}
