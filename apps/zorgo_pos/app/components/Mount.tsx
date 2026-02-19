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
import { useGetOrders } from "@zorgo/universal/store/OrderStore";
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
		OrderStore.getState().start();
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

		const appStartMs = new Date(timeInitialized() as any).getTime();
		const newOrders = orders.filter(
			(o) =>
				o.order_status === 1 &&
				new Date(o.time_placed as any).getTime() > appStartMs,
		);

		// Only auto-print orders that haven't been auto-printed yet
		const ordersToAutoPrint = newOrders.filter(
			(order) => !autoPrintedOrderIds.current.has(order.order_id),
		);

		if (ordersToAutoPrint.length === 0) return;

		// Add all new orders to the print queue
		ordersToAutoPrint.forEach((order) => {
			console.log("🖨️ Auto-queueing new order for printing:", order.order_id);
			console.log("   Order time placed:", order.time_placed);
			console.log("   App initialized:", timeInitialized());

			addToPrintQueue(order);
			// Mark this order as auto-printed so we don't queue it again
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
