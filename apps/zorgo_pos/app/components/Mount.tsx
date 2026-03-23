import { useEffect, useRef } from "react";
import {
    SessionStore,
    OrderStore,
    PrinterStore,
    DeviceStore,
    StripeStore,
    CashStore,
} from "@zorgo/native/store";
import { View, Text, PermissionsAndroid } from "react-native";
import { supabase } from "@zorgo/native/utils/supabase";
import MenuStore from "@zorgo/universal/store/MenuStore";
import Receipt from "@zorgo/native/components/Receipt";
import DrawerReport from "@zorgo/native/components/DrawerReport";
import {
    useGetOrderInQuestion,
    addToPrintQueue,
} from "@zorgo/native/store/PrinterStore";
import { useGetTimeInitialized } from "@zorgo/native/store";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import {
    BrandingStore,
    CartStore,
    LocationStore,
    LogStore,
    ReceiptStore,
} from "@zorgo/universal/store";
import { vars } from "nativewind";
import { Audio } from "expo-av";
import { Redirect, router, useRootNavigationState } from "expo-router";

export function Mount() {
    const user = SessionStore((state) => state.user) || undefined;
    const device = DeviceStore((state) => state.device) || undefined;

    const franchiseId = LocationStore((state) => state.franchiseId); // based off locationStore
    const locationId = LocationStore(
        (state) => state.selectedLocation?.location_id,
    );
    const orders = useOrderStore((state) => state.orders);
    const orderInQuestion = useGetOrderInQuestion();
    const timeInitialized = useGetTimeInitialized();
    const receiptConfig = ReceiptStore((state) => state.activeReceipt.config);

    const soundRef = useRef<Audio.Sound | null>(null);

    const navigationState = useRootNavigationState();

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

                console.log(
                    "Permission results:",
                    JSON.stringify(permissions, null, 2),
                );

                const allGranted = Object.values(permissions).every(
                    (status) => status === PermissionsAndroid.RESULTS.GRANTED,
                );

                permissionsGranted.current = allGranted;
                if (!allGranted) {
                    console.warn(
                        "Not all Bluetooth permissions granted:",
                        permissions,
                    );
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
	start session store, start logStore
	*/
    useEffect(() => {
        if (!device) return;
        const { appSource, appVersion } = DeviceStore.getState();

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
        console.log("[DEBUG] calling LocationStore.initialize with:", {
            user,
        });
        // Keep LocationStore in sync with the native auth store.
        // Many screens gate on LocationStore.user for POS flows.
        LocationStore.setState({ user });
        void LocationStore.getState()
            .initialize({ user })
            .catch((err) => {
                console.error("[Mount] LocationStore.initialize failed:", err);
                LogStore.getState().reportError(
                    err instanceof Error ? err : new Error(String(err)),
                );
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

        return () => MenuStore.getState().cleanup();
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
            CashStore.getState().initialize(locationId);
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
                o.order_status === 1 &&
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
