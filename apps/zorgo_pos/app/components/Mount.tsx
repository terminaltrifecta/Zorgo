import { useEffect, useRef } from "react";
import { View, Text, PermissionsAndroid, Platform } from "react-native";
import {
	SessionStore,
	OrderStore,
	PrinterStore,
	DeviceStore,
	StripeStore,
} from "@zorgo/native/store";
import { supabase } from "@zorgo/native/utils/supabase";
import { checkPosHealth } from "@zorgo/native/utils/checkHealth";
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
import { Audio } from "expo-av";

export function Mount() {
	const user = SessionStore((state) => state.user) || undefined;
	const sessionId = SessionStore((state) => state.sessionId);
	const device = DeviceStore((state) => state.device) || undefined;
	const deviceStatus = DeviceStore((state) => state.status);

	const franchiseId = LocationStore((state) => state.franchiseId); // based off locationStore
	const locationId = LocationStore(
		(state) => state.selectedLocation?.location_id,
	);

	const orders = useGetOrders();
	const orderInQuestion = useGetOrderInQuestion();
	const timeInitialized = useGetTimeInitialized();
	const receiptConfig = ReceiptStore((state) => state.activeReceipt.config);

	const soundRef = useRef<Audio.Sound | null>(null);

	// Track which orders have been auto-queued for printing

	console.log("[Mount] render, orders:", orders?.length);

	/*
	non-conditionals:
	start session store, start logStore
	*/
	useEffect(() => {
		const loadSound = async () => {
			const { sound } = await Audio.Sound.createAsync(
				require("../../assets/sounds/chime.mp3"), // 👈 your sound file
			);
			soundRef.current = sound;
		};

		loadSound();
		LocationStore.getState().setSupabaseClient(supabase);
		LogStore.getState().setSupabaseClient(supabase);
		DeviceStore.getState().initialize("pos");
		SessionStore.setState({ timeInitialized: new Date() });
		SessionStore.getState().authStateChangeHandler();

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

		return () => {
			soundRef.current?.unloadAsync();
		};
	}, []);

	/*
	conditionals based on having a device object:
	set interaction metadata/signature, start heartbeat
	*/
	useEffect(() => {
		if (!device) return;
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
		console.log("[DEBUG] calling LocationStore.initialize with:", {
			user,
		});
		LocationStore.getState().initialize({
			user,
		});
	}, [user]);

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
			OrderStore.getState().start(locationId); // pass locationId explicitly
			CartStore.getState().setLocationId(locationId);
		}
	}, [locationId]);

	useEffect(() => {
		if (deviceStatus === "unverified" && locationId) {
			DeviceStore.getState().registerDevice(locationId);
		}
	}, [deviceStatus, locationId]);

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
			console.log(
				"🖨️ Auto-queueing order:",
				order.order_id,
				"status:",
				order.order_status,
			);
			addToPrintQueue(order);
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
