import { generateCateringOrderPdf } from "./backend/cateringPdf";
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
            components: [
                { id: 30, name: "Pita Bread", quantity_servings: 1, component_type_id: 0 },
            ],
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
                    // Real spread components (Zestia component ids 316-319) are weight-measured
                    // (serving_weight: 2oz), matching production data — not left unset.
                    selections: [
                        { type: "component", id: 10, name: "Garlic Sauce", quantity: 1, upcharge: 0, serving_weight: 2, measurement_type: "weight" },
                        { type: "component", id: 11, name: "Yogurt Cucumber & Garlic Sauce", quantity: 1, upcharge: 0, serving_weight: 2, measurement_type: "weight" },
                    ],
                },
                {
                    rule_id: 446,
                    group_name: "Protein Choice",
                    // Real proteins (Zestia component ids 313/314) are weight-measured
                    // (serving_weight: 4.4oz); Falafel (id 338) is count-measured with no
                    // serving_weight, but should still split the headcount with its sibling
                    // meat, not claim the full per-guest amount.
                    selections: [
                        { type: "component", id: 20, name: "Traditional Gyro", quantity: 1, upcharge: 0, serving_weight: 4.4, measurement_type: "weight" },
                        { type: "component", id: 22, name: "Falafel", quantity: 1, upcharge: 0 },
                    ],
                },
                {
                    rule_id: 444,
                    group_name: "Pita Chips",
                    selections: [
                        { type: "item", id: 3, name: "Regular Pita Chips", quantity: 1, upcharge: 0 },
                    ],
                },
                // Real-world case (Zestia franchise_id 15, rule_id 464): the bundled pita chips
                // dip choice draws from the *same* spread components as "Choose your spreads"
                // (e.g. order_id 6505 picks YCG under both groups) — this is the merge bug.
                {
                    rule_id: 464,
                    group_name: "Pita Chip Dip Choice",
                    selections: [
                        { type: "component", id: 11, name: "Yogurt Cucumber & Garlic Sauce", quantity: 1, upcharge: 0, serving_weight: 2, measurement_type: "weight" },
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
// Mirrors what getOrderComponentBreakdown(order) would produce: flattened across the WHOLE
// order by component id, regardless of which rule group (or base item) it came from. YCG (id 11)
// is 223 from "Choose your spreads" + 223 from "Pita Chip Dip Choice" = 446 combined.
const components = [
    { id: 20, name: "Traditional Gyro", quantity_servings: 111.5 },
    { id: 22, name: "Falafel", quantity_servings: 111.5 },
    { id: 10, name: "Garlic Sauce", quantity_servings: 223 },
    { id: 11, name: "Yogurt Cucumber & Garlic Sauce", quantity_servings: 446 },
    { id: 30, name: "Pita Bread", quantity_servings: 223 },
] as any;

generateCateringOrderPdf(order, franchise, components)
    .then((buf) => {
        writeFileSync("catering-preview.pdf", buf);
        console.log("Written to catering-preview.pdf");
    });