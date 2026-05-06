import PrinterStore, { PrintState } from "../PrinterStore";
import { supabase } from "../../utils/supabase"
import usePrinterStore from "../PrinterStore";
import { ReceiptStyle } from "index";

export async function fetchReceiptStyles(
    franchiseId: number
) {

    const { data, error } = await supabase
        .from("receipts")
        .select("*")
        .eq("franchise_id", franchiseId)
        .single();

    console.log("fetchReceiptStyles", data, error);
    if (error) throw error;


    PrinterStore.setState({ receiptStyles: data as ReceiptStyle });

}