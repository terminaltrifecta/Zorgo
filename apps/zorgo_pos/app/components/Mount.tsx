import { useEffect } from "react"
import { supabase } from "../lib/supabase"
import MenuStore from "../store/slices/menu"
import SessionStore from "../store/slices/session"
import OrderStore from "../store/slices/orders"
import PrintStore from "../store/slices/printer"
import { Platform, View, Text, PermissionsAndroid } from "react-native"
import Receipt from "./Receipt"
import { Order } from "../config/interfaces"
import { useGetReceiptTemplates, useGetReceiptComponents, useGetOrderInQuestion, setOrderInQuestion, printReceipt } from "../store/slices/printer"
import { useGetOrders } from "../store/slices/orders"


export function Mount() {

    const orders = useGetOrders();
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

    // Listen for changes in orders array and print new orders

    useEffect(() => {
        if (orders && orders.length > 0) {
            // Get the most recent order (last in the array)
            const latestOrder = orders[orders.length - 1];
            if (latestOrder && latestOrder.order_id) {
                setOrderInQuestion(latestOrder);
                setTimeout(() => {
                    printReceipt();
                }, 2000);
            }
        }
    }, [orders]);


    // Subscribe to store slices so component re-renders when data loads/changes
    const receiptTemplates = useGetReceiptTemplates();
    const orderInQuestion = useGetOrderInQuestion();

    // Check if we have actual data loaded (not just initialized)
    const hasReceiptTemplates = receiptTemplates && receiptTemplates.length > 0;
    const hasOrderInQuestion = orderInQuestion && Object.keys(orderInQuestion).length > 0;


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