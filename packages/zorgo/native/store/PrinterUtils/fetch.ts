import PrinterStore, { PrintState } from "../PrinterStore";
import { supabase } from "../../utils/supabase"
import { ReceiptStyle } from "../../../universal/interfaces";
import { defaultStyle } from "../PrinterStore";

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

    // return each style if they exist for the franchise, else use the default receipt

    const customerReceipt: ReceiptStyle = data.find((row: RowSchema) => row.type === "customer")?.config ?? defaultStyle;
    const kitchenReceipt: ReceiptStyle = data.find((row: RowSchema) => row.type === "kitchen")?.config ?? defaultStyle;
    const merchantReceipt: ReceiptStyle = data.find((row: RowSchema) => row.type === "merchant")?.config ?? defaultStyle;


    return {
        customerReceipt,
        kitchenReceipt,
        merchantReceipt,
    }

}
