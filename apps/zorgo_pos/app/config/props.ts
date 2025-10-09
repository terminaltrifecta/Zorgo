import { Order, ReceiptLayout, ReceiptComponent } from "./interfaces";

// Props for all receipt components
export interface ReceiptComponentProps {
    order: Order;
    layout: ReceiptLayout; // contains the properties & metadata
    component: ReceiptComponent; // contains the default_properties
}