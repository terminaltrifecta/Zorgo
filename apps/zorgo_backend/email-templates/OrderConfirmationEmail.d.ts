import * as React from "react";
interface Customer {
    first_name: string;
    last_name: string;
    phone: string;
    email?: string;
}
interface OrderItem {
    item_id: number;
    quantity: number;
    price: number;
    selections?: RuleSelection[];
    notes?: string;
}
interface RuleSelection {
    rule_id: number;
    selections: Selection[];
}
interface Selection {
    type: "item" | "component";
    id: number;
    quantity: number;
    upcharge: number;
}
interface Order {
    customer: Customer;
    location_id: number;
    method_id: number;
    type_id: number;
    items: OrderItem[];
    requested_time?: number;
}
interface OrderConfirmationEmailProps {
    order: Order;
    restaurant: {
        name: string;
        locationName: string;
        address?: string;
    };
    subtotal: number;
    tax: number;
    total: number;
    orderNumber: string;
}
export declare const OrderConfirmationEmail: ({ order, restaurant, subtotal, tax, total, orderNumber, }: OrderConfirmationEmailProps) => React.JSX.Element;
export default OrderConfirmationEmail;
//# sourceMappingURL=OrderConfirmationEmail.d.ts.map