import { useEffect, useRef } from "react";
import { View, Text, PermissionsAndroid, Platform } from "react-native";
import {
	SessionStore,
	OrderStore,
	PrinterStore,
	DeviceStore,
	StripeStore,
	CashStore,
} from "@zorgo/native/store";
import { supabase } from "@zorgo/native/utils/supabase";
import { checkPosHealth } from "@zorgo/native/utils/checkHealth";
import MenuStore from "@zorgo/universal/store/MenuStore";
import Receipt from "@zorgo/native/components/Receipt";
import DrawerReport from "@zorgo/native/components/DrawerReport";
import {
	useGetOrderInQuestion,
	addToPrintQueue,
} from "@zorgo/native/store/PrinterStore";
import { useGetTimeInitialized } from "@zorgo/native/store/SessionStore";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import {
	AgentAlertStore,
	BrandingStore,
	CartStore,
	LocationStore,
	LogStore,
	ReceiptStore,
	InventoryStore,
} from "@zorgo/universal/store";
import { Audio } from "expo-av";
import { Redirect } from "expo-router";


export function Mount() {
	const user = SessionStore((state) => state.user);
	const sessionId = SessionStore((state) => state.sessionId);
	const device = DeviceStore((state) => state.device);
	const deviceStatus = DeviceStore((state) => state.status);

	const franchiseId = LocationStore((state) => state.franchiseId); // based off locationStore
	const locationId = LocationStore(
		(state) => state.selectedLocation?.location_id,
	);
	const orders = useOrderStore((state) => state.orders);
	const orderInQuestion = useGetOrderInQuestion();
	const timeInitialized = useGetTimeInitialized();
	const receiptConfig = ReceiptStore((state) => state.activeReceipt.config);

	const soundRef = useRef<Audio.Sound | null>(null);

	// Track which orders have been auto-queued for printing
	/*
	non-conditionals:
	start session store, start logStore
	*/
	const permissionsGranted = useRef(false);

	useEffect(() => {
		const init = async () => {
			// Set supabase clients and start session immediately — none of this
			// requires Bluetooth permissions and should not be blocked by the dialog.
			LocationStore.getState().setSupabaseClient(supabase);
			LogStore.getState().setSupabaseClient(supabase);
			SessionStore.setState({ timeInitialized: new Date() });
			SessionStore.getState().start();

			// Request Bluetooth/location permissions separately.
			try {
				const permissions = await PermissionsAndroid.requestMultiple([
					PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
					PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
					PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
					PermissionsAndroid.PERMISSIONS.BLUETOOTH_ADVERTISE,
				]);

				const allGranted = Object.values(permissions).every(
					(status) => status === PermissionsAndroid.RESULTS.GRANTED,
				);

				permissionsGranted.current = allGranted;
				if (!allGranted) {
					console.warn("Not all Bluetooth permissions granted:", permissions);
				}
			} catch (error) {
				console.error("Permission request error:", error);
			}
			DeviceStore.getState().initialize("pos");
			PrinterStore.getState().initializeStarManager();
		};

		init();

		return () => {
			soundRef.current?.unloadAsync();
			SessionStore.getState().cleanup();
		};
	}, []);


	/*
	conditionals based on having a device object:
	set interaction metadata/signature, start heartbeat
	*/
	useEffect(() => {
		if (!device) {
			return;
		}
		LogStore.getState().setMetadata({
			app_version: DeviceStore.getState().appVersion,
			device_model: device.device_name || undefined,
			os: Platform.OS,
		});

		return () => LogStore.getState().stopHeartbeat();
	}, [device]);

	useEffect(() => {
		if (!device) return;
		LogStore.getState().setSignature({
			project_id: "pos",
			device_id: String(device.device_id),
			session_id: sessionId,
		});
	}, [device, sessionId]);

	useEffect(() => {
		if (!device) return;
		LogStore.getState().startHeartbeat(checkPosHealth);
		return () => LogStore.getState().stopHeartbeat();
	}, [device, locationId]);

	/*
	conditionals based on having a VALID device object:
	initialize locationStore
	*/
	useEffect(() => {
		LocationStore.getState()
			.initialize({
				user: user ?? undefined,
				...(device ? { device } : {}),
			})
			.catch((err) => console.error("[Mount] LocationStore.initialize failed:", err));
	}, [user, device]);

	/*
	conditionals based on having a based on having a franchiseId:
	initialize MenuStore, OrderStore, BrandingStore, ReceiptStore
	*/
	useEffect(() => {
		if (!franchiseId) {
			return;
		}

		MenuStore.getState().setFranchiseId(franchiseId);
		MenuStore.getState().start();
		BrandingStore.getState().initialize();
		ReceiptStore.getState().setSupabaseClient(supabase);
		ReceiptStore.getState().initialize().catch(console.error);

		return () => MenuStore.getState().cleanup();
	}, [franchiseId]);

	useEffect(() => {
		if (!franchiseId) {
			return;
		}
		AgentAlertStore.getState().setSupabaseClient(supabase);
		void AgentAlertStore.getState().fetchAlerts(
			franchiseId,
			locationId,
			"pos",
		);
		AgentAlertStore.getState().subscribe(franchiseId, locationId, "pos");
		return () => {
			AgentAlertStore.getState().unsubscribe();
		};
	}, [franchiseId, locationId]);

	/*
	conditionals based on having a based on having a locationId:
	re-start orderstore if locationId changes to get fresh order data
	change locationId in cartStore to ensure carts are sent to the right location
	*/
	useEffect(() => {
		if (locationId) {
			OrderStore.getState().start(locationId);
			CartStore.getState().setLocationId(locationId);
			CashStore.getState().initialize(locationId);
			InventoryStore.getState().fetchStock(locationId);
			InventoryStore.getState().fetchForecast(locationId);
		}
		return () => OrderStore.getState().cleanup();
	}, [locationId]);

	useEffect(() => {
		if (!orders || orders.length === 0) return;

		const initializedAt = timeInitialized();
		if (!initializedAt) return;
		const appStartMs = new Date(initializedAt as any).getTime();
		if (isNaN(appStartMs)) return;

		const newOrders = orders.filter(
			(o) =>
				(o.order_status === 1 || o.order_status === 6) &&
				new Date(o.time_placed as any).getTime() > appStartMs,
		);

		if (newOrders.length === 0) return;

		if (soundRef.current) {
			soundRef.current.replayAsync(); // replayAsync works even if it already played
		}

		newOrders.forEach((order) => {
			addToPrintQueue(order);
		});
	}, [orders, timeInitialized]);

	return (
		<>
			{!user && <Redirect href="/settings" />}
			<View style={{ position: "absolute", left: -3000 }}>
				<Receipt
					order={(orderInQuestion as any) ?? null}
					config={receiptConfig as any}
				/>
			</View>
			<View style={{ position: "absolute", left: -3000 }}>
				<DrawerReport />
			</View>
		</>
	);
}

export default Mount;
