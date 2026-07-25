import type { Order } from "../../universal/interfaces";
import { mapOrderRow } from "../../universal/utils/orderUtils";
import { createBackendSupabase } from "../supabase";

const supabase = createBackendSupabase("zorgo-orders");

// Canonical backend order read: one nested select → mapOrderRow. Shared by
// main_service routes and the integrations engine so every backend consumer
// sees the same Order shape.
export async function fetchOrder(orderId: number): Promise<Order | null> {
	const { data, error } = await supabase
		.from("orders")
		.select(
			`*,

			charges (
				*
			),

			locations (name),

			customers
			(customer_id, first_name, last_name, phone_number, email),

			order_items
			(
				order_item_id, item_id, quantity, price_at_order, order_id, comments, status, applied_promo_id, discount_amount,
				items (
					item_id, name, price,
					base_items (
						base_item_id, category_id, name,
						categories (category_id, name, is_catering)
					)
				),
				order_item_selected_items (
					order_item_id, rule_id, item_id, quantity, upcharge_price,
					items (
						item_id, name, price,
						base_items (
							base_item_id, category_id, name,
							categories (category_id, name, is_catering)
						)
					),
					item_rules (rule_id, group_name)
				),
				order_item_selected_components (
					order_item_id, rule_id, component_id, quantity, upcharge_price,
					components (id, name, component_type_id, serving_weight, measurement_type, display_unit), item_rules (rule_id, group_name)
				),
				order_item_components (
					order_item_id, component_id, quantity_servings, is_base,
					components (id, name, component_type_id, serving_weight, measurement_type, display_unit)
				)
			)`,
		)
		.eq("order_id", orderId)
		.single();
	if (error || !data) return null;
	return mapOrderRow(data);
}
