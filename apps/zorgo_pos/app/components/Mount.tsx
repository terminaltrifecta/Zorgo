import { useEffect, useRef } from "react"
import { MenuStore, SessionStore, OrderStore, PrinterStore, Receipt, useGetReceiptTemplates, useGetOrderInQuestion, setOrderInQuestion, printReceipt, useGetSelectedLocation, useGetTimeInitialized, useGetOrders, addToPrintQueue } from "@zorgo/shared"
import { View, Text, PermissionsAndroid } from "react-native"


export function Mount() {
    const orders = useGetOrders();
    const location = useGetSelectedLocation();
    const receiptTemplates = useGetReceiptTemplates();
    const orderInQuestion = useGetOrderInQuestion();
    const hasReceiptTemplates = receiptTemplates && receiptTemplates.length > 0;
    const hasOrderInQuestion = orderInQuestion && Object.keys(orderInQuestion).length > 0;
    const timeInitialized = useGetTimeInitialized();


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
                PrinterStore.getState().initializeManager();
                SessionStore.getState().start();

                OrderStore.getState().start();
                MenuStore.getState().start();
                PrinterStore.getState().initializeReceipts();
            } catch (error) {
                console.error('Permission request error:', error);
            }
        };

        requestPermissions();
    }, []);

    useEffect(() => {
        SessionStore.getState().fetchForceClose();
        console.log("fetching force close");
    }, [location]);

    // print new orders as they come in
    useEffect(() => {
        if (!orders || orders.length === 0) return;
        if (!hasReceiptTemplates) return;

        const appStartMs = new Date(timeInitialized() as any).getTime();
        const newOrders = orders.filter(o =>
            o.order_status === 1 && new Date(o.time_placed as any).getTime() > appStartMs
        );
        console.log("time init check", timeInitialized())

        if (newOrders.length === 0) return;

        // Process only the first new order
        const orderToPrint = newOrders[0];

        console.log("Auto-printing new order:", orderToPrint.order_id);
        console.log("Time initialized:", timeInitialized());
        console.log("Order time placed:", orderToPrint.time_placed);


        addToPrintQueue(orderToPrint);

    }, [orders, hasReceiptTemplates]);

    return (
        <>
            {hasReceiptTemplates && hasOrderInQuestion ? (
                <View style={{ position: "absolute", left: -5000, bottom: -5000 }}><Receipt receiptTemplate={receiptTemplates[0]} /></View>

            ) : (
                <View style={{ padding: 20, position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "white", zIndex: -1 }}>
                    {receiptTemplates && receiptTemplates.length === 0 && (
                        <Text>No receipt templates found - check database</Text>
                    )}
                    {orderInQuestion && Object.keys(orderInQuestion).length === 0 && (
                        <Text>Order is empty</Text>
                    )}
                </View>
            )}
        </>

    )
}


export default Mount;