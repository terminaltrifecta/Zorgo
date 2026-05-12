import PrinterStore, { PrintState } from "../PrinterStore";
import { supabase } from "../../utils/supabase"
import { ReceiptStyle } from "../../../universal/interfaces";

interface RowSchema {
    id: string;
    franchise_id: number;
    type: "kitchen" | "customer" | "merchant";
    config: ReceiptStyle;
    isActive: boolean;
    created_at: string;
    updated_at: string;
}


export async function fetchReceiptStyles(
    franchiseId?: number
) {

    const { data, error } = await supabase
        .from("receipts")
        .select("*")
        .eq("franchise_id", franchiseId ?? 1)

    console.log("fetchReceiptStyles", data, error);
    if (error) throw error;

    const customerReceipt: RowSchema[] = data.filter((row: RowSchema) => row.type === "customer")
    const kitchenReceipt: RowSchema[] = data.filter((row: RowSchema) => row.type === "kitchen")
    const merchantReceipt: RowSchema[] = data.filter((row: RowSchema) => row.type === "merchant")


    if (customerReceipt.length > 0) {
        PrinterStore.getState().setReceiptStyle("customer", customerReceipt[0].config)
        console.log("customer receipt styles", JSON.stringify(customerReceipt[0].config, null, 2))
    }
    else {
        console.log("no customer receipt found")
    }
    if (kitchenReceipt.length > 0) {
        PrinterStore.getState().setReceiptStyle("kitchen", kitchenReceipt[0].config)
        console.log("kitchen receipt styles", JSON.stringify(kitchenReceipt[0].config, null, 2))
    }
    else {
        console.log("no kitchen receipt found")
    }
    if (merchantReceipt.length > 0) {
        PrinterStore.getState().setReceiptStyle("merchant", merchantReceipt[0].config)
        console.log("merchant receipt styles", JSON.stringify(merchantReceipt[0].config, null, 2))
    }
    else {
        console.log("no merchant receipt found")
    }


}
