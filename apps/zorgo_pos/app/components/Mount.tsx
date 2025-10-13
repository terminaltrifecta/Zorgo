import { useEffect } from "react"
import MenuStore from "../store/slices/menu"
import SessionStore, { useGetSelectedLocation } from "../store/slices/session"
import OrderStore from "../store/slices/orders"
import PrintStore from "../store/slices/printer"
import { Platform, View, Text, PermissionsAndroid } from "react-native"
import Receipt from "./Receipt"
import { useGetReceiptTemplates, useGetReceiptComponents, useGetOrderInQuestion, setOrderInQuestion, printReceipt } from "../store/slices/printer"
import { useGetOrders } from "../store/slices/orders"
import { useTimeInitialized } from "../store/slices/session"


export function Mount() {
    const orders = useGetOrders();
    const location = useGetSelectedLocation();
    const receiptTemplates = useGetReceiptTemplates();
    const orderInQuestion = useGetOrderInQuestion();
    const hasReceiptTemplates = receiptTemplates && receiptTemplates.length > 0;
    const hasOrderInQuestion = orderInQuestion && Object.keys(orderInQuestion).length > 0;
    const timeInitialized = useTimeInitialized();

    useEffect(() => {
        // request bluetooth before initializing manager
        PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
        PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN);
        PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT);
        PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.BLUETOOTH_ADVERTISE);

        PrintStore.getState().initializeManager();
        SessionStore.getState().start();

        OrderStore.getState().start();
        MenuStore.getState().start();
        PrintStore.getState().initializeReceipts();
        console.log("Mount");

    }, []);

    useEffect(() => {
        SessionStore.getState().fetchForceClose();
        console.log("fetching force close");
    }, [location]);

    // print new orders as they come in
    useEffect(() => {
        if (orders && orders.length > 0) {
            const latestOrder = orders[orders.length - 1];
            if (latestOrder && latestOrder.order_id) {
                setOrderInQuestion(latestOrder);
                setTimeout(() => {
                    printReceipt();
                }, 2000);
            }
        }
    }, [orders]);

    return (
        <>
            {hasReceiptTemplates && hasOrderInQuestion ? (
                <Receipt order={orderInQuestion} receiptTemplate={receiptTemplates[0]} />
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