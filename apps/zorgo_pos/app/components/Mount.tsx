import { useEffect, useRef } from "react";
import {
	SessionStore,
	OrderStore,
	PrinterStore,
	DeviceStore,
} from "@zorgo/native/store";
import { View, Text, PermissionsAndroid } from "react-native";
import { supabase } from "@zorgo/native/utils/supabase";
import MenuStore from "@zorgo/universal/store/MenuStore";
import Receipt from "@zorgo/native/components/Receipt";
import {
	useGetOrderInQuestion,
	addToPrintQueue,
} from "@zorgo/native/store/PrinterStore";
import useGetSelectedLocation from "@zorgo/native/store/SessionStore";
import { useGetTimeInitialized } from "@zorgo/native/store/SessionStore";
import useOrderStore, { useGetOrders } from "@zorgo/universal/store/OrderStore";
import {
	BrandingStore,
	CartStore,
	LocationStore,
	LogStore,
	ReceiptStore,
} from "@zorgo/universal/store";
import { vars } from "nativewind";

export function Mount() {
	const user = SessionStore((state) => state.user) || undefined;
	const deviceStatus = DeviceStore((state) => state.status);
	const device = DeviceStore((state) => state.device) || undefined;

	const franchiseId = LocationStore((state) => state.franchiseId); // based off locationStore
	const locationId = LocationStore(
		(state) => state.selectedLocation?.location_id,
	);
	const orders = useGetOrders();
	const orderInQuestion = useGetOrderInQuestion();
	const timeInitialized = useGetTimeInitialized();
	const receiptConfig = ReceiptStore((state) => state.activeReceipt.config);

	// Track which orders have been auto-queued for printing
	const autoPrintedOrderIds = useRef<Set<number>>(new Set());

	console.log("[Mount] render, orders:", orders?.length);

	/*
	non-conditionals:
	start session store, start logStore
	*/
	useEffect(() => {
		LocationStore.getState().setSupabaseClient(supabase);
		LogStore.getState().setSupabaseClient(supabase);
		DeviceStore.getState().initialize("pos");
		SessionStore.setState({ timeInitialized: new Date() });


		const requestPermissions = async () => {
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

				if (!allGranted) {
					console.warn("Not all Bluetooth permissions granted:", permissions);
				}

				// Initialize after permissions are requested (whether granted or not)
				PrinterStore.getState().initializeStarManager();
			} catch (error) {
				console.error("Permission request error:", error);
			}
		};

		requestPermissions();
	}, []);

	/*
	conditionals based on having a device object:
	start session store, start logStore
	*/
	useEffect(() => {
		if (!device) return;
		const { appSource, appVersion } = DeviceStore.getState();

		SessionStore.getState().start(device);

		LogStore.getState().setContext({
			deviceId: device.device_id,
			locationId: device.location_id,
			appSource: appSource!,
			appVersion,
		});
		LogStore.getState().startHeartbeat();


		return () => LogStore.getState().stopHeartbeat();
	}, [device]);

	/*
	conditionals based on having a VALID device object:
	initialize locationStore
	*/
	useEffect(() => {
		LocationStore.getState().initialize({
			device: deviceStatus === "verified" ? device : undefined, // only pass device if it is verified
			user: device ? undefined : user, // only pass user if device is not verified
		});
	}, [device, deviceStatus]);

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
	}, [franchiseId]);

	/*
	conditionals based on having a based on having a locationId:
	re-start orderstore if locationId changes to get fresh order data
	change locationId in cartStore to ensure carts are sent to the right location
	*/
	useEffect(() => {
		if (locationId) {
			const orderStoreLocationId =
				(OrderStore.getState() as any)?.location_id ?? null;

			if (orderStoreLocationId !== locationId) {
				OrderStore.getState().start();
			}

			CartStore.getState().setLocationId(locationId);
		}
	}, [locationId]);


	// ensure orders print as they come in (BROKEN)
	useEffect(() => {
		if (!orders || orders.length === 0) return;

		const initializedAt = timeInitialized();
		if (!initializedAt) return;
		const appStartMs = new Date(initializedAt as any).getTime();
		if (isNaN(appStartMs)) return;

		const newOrders = orders.filter(
			(o) =>
				(o.order_status === 1 || o.order_status === 6) &&
				new Date(o.time_placed as any).getTime() > appStartMs &&
				!autoPrintedOrderIds.current.has(o.order_id)
		);

		if (newOrders.length === 0) return;

		newOrders.forEach((order) => {
			console.log("🖨️ Auto-queueing order:", order.order_id, "status:", order.order_status);
			addToPrintQueue(order);
			autoPrintedOrderIds.current.add(order.order_id);
		});
	}, [orders, timeInitialized]);

	return (
		<>
			<View style={{ position: "absolute", left: -3000 }}>
				<Receipt
					order={(orderInQuestion as any) ?? null}
					config={receiptConfig as any}
				/>
			</View>
		</>
	);
}

export default Mount;
