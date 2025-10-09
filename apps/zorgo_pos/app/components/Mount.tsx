import { useEffect } from "react"
import { supabase } from "../lib/supabase"
import MenuStore from "../store/slices/menu"
import SessionStore from "../store/slices/session"
import OrderStore from "../store/slices/orders"
import PrintStore from "../store/slices/printer"
import { Platform, View, Text } from "react-native"
import Receipt from "./Receipt"
import { Order } from "../config/interfaces"
import { useGetReceiptTemplates, useGetReceiptComponents, useGetOrderInQuestion } from "../store/slices/printer"


export function Mount() {


    useEffect(() => {



        PrintStore.getState().initializeManager();
        SessionStore.getState().start();

        OrderStore.getState().start();
        MenuStore.getState().start();
        PrintStore.getState().initializeReceipts();
        console.log("Mount");


    }, []);


    const workingOrder: Order = {
        time_placed: new Date(),
        customer: {
            first_name: "",
            last_name: "",
            phone: "",
            email: "",
        },
        location_id: 0,
        order_status: 0,
        method_id: 0,
        order_id: 0,
        type_id: 0,
        items: [],
    }

    // Subscribe to store slices so component re-renders when data loads/changes
    const receiptTemplates = useGetReceiptTemplates();
    const receiptComponents = useGetReceiptComponents();
    const orderInQuestion = useGetOrderInQuestion();

    console.log("=== MOUNT DEBUG ===");
    console.log("receiptTemplates:", receiptTemplates, "length:", receiptTemplates?.length);
    console.log("receiptComponents:", receiptComponents, "length:", receiptComponents?.length);
    console.log("orderInQuestion:", orderInQuestion);

    // Check if we have actual data loaded (not just initialized)
    const hasReceiptTemplates = receiptTemplates && receiptTemplates.length > 0;
    const hasOrderInQuestion = orderInQuestion && Object.keys(orderInQuestion).length > 0;

    console.log("hasReceiptTemplates:", hasReceiptTemplates);
    console.log("hasOrderInQuestion:", hasOrderInQuestion);

    return (
        <>
            {hasReceiptTemplates && hasOrderInQuestion ? (
                <Receipt order={orderInQuestion} receiptTemplate={receiptTemplates[0]} />
            ) : (
                <View style={{ padding: 20 }}>
                    <Text>Loading...</Text>
                    <Text>Templates loaded: {hasReceiptTemplates ? 'YES' : 'NO'}</Text>
                    <Text>Order loaded: {hasOrderInQuestion ? 'YES' : 'NO'}</Text>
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