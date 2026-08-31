import { generateOrderPdf, ORDER_PDF_BRIEF } from "./backend/cateringPdf";
import { writeFileSync } from "fs";

const order = {
    order_id: "TEST-001",
    customer: { first_name: "Jane", last_name: "Smith", phone: "5551234567", email: "jane@example.com" },
    time_requested: new Date("2026-07-04T18:00:00").toISOString(),
    delivery_address: "123 Main St, Chicago IL",
    items: [
        {
            order_item_id: 1,
            item_id: 386,
            name: "Zestia Catering Package",
            per_person: true,
            quantity: 223,
            price: 0,
            category_id: 1,
            selections: [
                {
                    rule_id: 438,
                    group_name: "Beverages",
                    selections: [
                        { type: "item", id: 1, name: "Unsweetened Pure Leaf Tea", quantity: 1, upcharge: 0 },
                    ],
                },
                {
                    rule_id: 439,
                    group_name: "Spinach Pie",
                    selections: [
                        { type: "item", id: 2, name: "Spinach Pies", quantity: 1, upcharge: 0 },
                    ],
                },
                {
                    rule_id: 443,
                    group_name: "Choose your spreads",
                    selections: [
                        { type: "component", id: 10, name: "Garlic Sauce", quantity: 1, upcharge: 0 },
                        { type: "component", id: 11, name: "Yogurt Cucumber & Garlic Sauce", quantity: 1, upcharge: 0 },
                    ],
                },
                {
                    rule_id: 446,
                    group_name: "Protein Choice",
                    selections: [
                        { type: "component", id: 20, name: "Traditional Gyro", quantity: 1, upcharge: 0 },
                        { type: "component", id: 21, name: "Grilled Chicken Breast", quantity: 1, upcharge: 0 },
                    ],
                },
                {
                    rule_id: 444,
                    group_name: "Pita Chips",
                    selections: [
                        { type: "item", id: 3, name: "Regular Pita Chips", quantity: 1, upcharge: 0 },
                    ],
                },
                {
                    rule_id: 445,
                    group_name: "Trays",
                    selections: [
                        { type: "item", id: 4, name: "French Fries", quantity: 1, upcharge: 0 },
                        { type: "item", id: 5, name: "Greek Fries", quantity: 1, upcharge: 0 },
                    ],
                },
            ],
        },
    ],
    subtotal: 45000,
    service_fee: 2250,
    tax: 4725,
    total: 51975,
} as any;

const franchise = { name: "Zestia" } as any;
const components = [
    { id: 20, name: "Traditional Gyro", quantity_servings: 112 },
    { id: 21, name: "Grilled Chicken Breast", quantity_servings: 111 },
    { id: 10, name: "Garlic Sauce", quantity_servings: 223 },
    { id: 11, name: "Yogurt Cucumber & Garlic Sauce", quantity_servings: 223 },
] as any;

generateOrderPdf(order, franchise, { components, sections: ORDER_PDF_BRIEF })
    .then((buf) => {
        writeFileSync("catering-preview.pdf", buf);
        console.log("Written to catering-preview.pdf");
    });