import { useEffect, useRef } from "react"
import { SessionStore, OrderStore, PrinterStore, DeviceStore } from "@zorgo/native/store"
import { View, Text, PermissionsAndroid } from "react-native"
import { supabase } from "@zorgo/native/utils/supabase";
import MenuStore from "@zorgo/universal/store/MenuStore";
import Receipt from "@zorgo/native/components/Receipt"
import { useGetReceiptTemplates, useGetOrderInQuestion, setOrderInQuestion, printReceipt, addToPrintQueue } from "@zorgo/native/store/PrinterStore"
import useGetSelectedLocation from "@zorgo/native/store/SessionStore";
import { useGetTimeInitialized } from "@zorgo/native/store/SessionStore";
import { useGetOrders } from "@zorgo/universal/store/OrderStore";
import { BrandingStore, CartStore, LocationStore } from "@zorgo/universal/store";
import LogStore from "@zorgo/universal/store/LogStore";
import { useHeartbeat } from "@zorgo/universal/utils";
import { vars } from "nativewind";

export function Mount() {

    const user = SessionStore((state) => state.user);
	const device = DeviceStore((state) => state.device);
	const appSource = DeviceStore((state) => state.appSource);
	const appVersion = DeviceStore((state) => state.appVersion);
	const deviceId = device?.device_id ?? null;
	const deviceLocationId = device?.location_id ?? null;

	useHeartbeat(deviceId, deviceLocationId);
	const franchiseId = LocationStore((state) => state.franchiseId);
	const locationId = LocationStore(
		(state) => state.selectedLocation?.location_id
	);

	// these start right away so user can select a location
	useEffect(() => {
		LocationStore.getState().setSupabaseClient(supabase);
		SessionStore.getState().start();
		DeviceStore.getState().initialize("pos");
	}, []);

	useEffect(() => {
		if (!device || !appSource) {
			return;
		}
		LogStore.getState().setContext({
			deviceId: device.device_id,
			locationId: device.location_id,
			appSource,
			appVersion,
		});
	}, [device, appSource, appVersion]);

	useEffect(() => {
		if (deviceLocationId && !locationId) {
			LocationStore.getState().setSelectedLocationById(deviceLocationId);
		}
	}, [deviceLocationId, locationId]);

	useEffect(() => {
		const globalObj = globalThis as any;
		const errorUtils = globalObj?.ErrorUtils;

		if (!errorUtils?.setGlobalHandler) {
			return;
		}

		const defaultHandler = errorUtils.getGlobalHandler?.();
		errorUtils.setGlobalHandler((error: Error, isFatal?: boolean) => {
			LogStore.getState().reportError(error, !!isFatal);

			defaultHandler?.(error, isFatal);
		});

		return () => {
			if (defaultHandler) {
				errorUtils.setGlobalHandler(defaultHandler);
			}
		};
	}, []);

	useEffect(() => {
		const originalLog = console.log;
		const originalWarn = console.warn;
		const originalError = console.error;
		const criticalPatterns = [
			/\bSessionStore\b/i,
			/\bAuthStore\b/i,
			/\bOrderStore\b/i,
			/\bStripe\b/i,
			/\bpayment\b/i,
			/\breader\b/i,
			/\border\b/i,
		];

		const toText = (value: unknown) => {
			if (value instanceof Error) {
				return `${value.name}: ${value.message}`;
			}
			if (typeof value === "string") {
				return value;
			}
			try {
				return JSON.stringify(value);
			} catch {
				return String(value);
			}
		};

		const isCriticalError = (args: unknown[]) => {
			const message = args.map(toText).join(" ");
			return criticalPatterns.some((pattern) => pattern.test(message));
		};

		console.log = (...args: any[]) => {
			LogStore.getState().info(args.map(String).join(" "));
			originalLog(...args);
		};

		console.warn = (...args: any[]) => {
			LogStore.getState().warn(args.map(String).join(" "));
			originalWarn(...args);
		};

		console.error = (...args: any[]) => {
			if (isCriticalError(args)) {
				LogStore.getState().error(args.map(String).join(" "));
			}
			originalError(...args);
		};

		return () => {
			console.log = originalLog;
			console.warn = originalWarn;
			console.error = originalError;
		};
	}, []);

	// get locations + franchises once logged in
	useEffect(() => {
		if (user) {
			LocationStore.getState().initialize(user);
		}
	}, [user]);

	// menu store locked behind selected franchise id
	useEffect(() => {
		if (!franchiseId) {
			return;
		}

		MenuStore.getState().setFranchiseId(franchiseId);
		MenuStore.getState().start();
        OrderStore.getState().start();
        BrandingStore.getState().initialize();
	}, [franchiseId]);

	useEffect(() => {
		if (locationId) {
			const orderStoreLocationId = (OrderStore.getState() as any)?.location_id ?? null;

			if (orderStoreLocationId !== locationId) {
				OrderStore.getState().start();
			}

			CartStore.getState().setLocationId(locationId);
		}
	}, [locationId]);

    
    const orders = useGetOrders();
    const location = useGetSelectedLocation();
    const receiptTemplates = useGetReceiptTemplates();
    const orderInQuestion = useGetOrderInQuestion();
    const hasReceiptTemplates = receiptTemplates && receiptTemplates.length > 0;
    const hasOrderInQuestion = orderInQuestion && Object.keys(orderInQuestion).length > 0;
    const timeInitialized = useGetTimeInitialized();

    // Track which orders have been auto-queued for printing
    const autoPrintedOrderIds = useRef<Set<number>>(new Set());


    useEffect(() => {
        // request bluetooth before initializing manager
        const requestPermissions = async () => {
            try {
                const permissions = await PermissionsAndroid.requestMultiple([
                    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
                    PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
                    PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
                    PermissionsAndroid.PERMISSIONS.BLUETOOTH_ADVERTISE,
                ]);

                const allGranted = Object.values(permissions).every(
                    status => status === PermissionsAndroid.RESULTS.GRANTED
                );

                if (!allGranted) {
                    console.warn('Not all Bluetooth permissions granted:', permissions);
                }

                // Initialize after permissions are requested (whether granted or not)
                PrinterStore.getState().initializeStarManager();
                SessionStore.getState().start();
                PrinterStore.getState().fetchReceiptComponents();
            } catch (error) {
                console.error('Permission request error:', error);
            }
        };

        requestPermissions();
    }, []);

    // print new orders as they come in
    useEffect(() => {
        if (!orders || orders.length === 0) return;
        if (!hasReceiptTemplates) return;

        const appStartMs = new Date(timeInitialized() as any).getTime();
        const newOrders = orders.filter(o =>
            o.order_status === 1 && new Date(o.time_placed as any).getTime() > appStartMs
        );

        // Only auto-print orders that haven't been auto-printed yet
        const ordersToAutoPrint = newOrders.filter(
            order => !autoPrintedOrderIds.current.has(order.order_id)
        );

        if (ordersToAutoPrint.length === 0) return;

        // Add all new orders to the print queue
        ordersToAutoPrint.forEach(order => {
            console.log("🖨️ Auto-queueing new order for printing:", order.order_id);
            console.log("   Order time placed:", order.time_placed);
            console.log("   App initialized:", timeInitialized());

            addToPrintQueue(order);
            // Mark this order as auto-printed so we don't queue it again
            autoPrintedOrderIds.current.add(order.order_id);
        });

    }, [orders, hasReceiptTemplates, timeInitialized]);

    return (
        <>
            {hasReceiptTemplates ? (
                <View style={{ position: "absolute", left: -3000 }}>
                    <Receipt receiptTemplate={receiptTemplates[0]} order={(orderInQuestion as any) ?? null} />
                </View>

            ) : (
                <View style={{ padding: 20, position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "white", zIndex: -1 }}>
                    {receiptTemplates && receiptTemplates.length === 0 && (
                        <Text>No receipt templates found - check database</Text>
                    )}
                </View>
            )}
        </>

    )
}


export default Mount;