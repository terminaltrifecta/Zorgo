import type {
	BaseItem,
	Category,
	ItemVariant,
	Order,
	OrderItem,
} from "../../universal/interfaces";
import { ORDER_STORE_CONSTANTS } from "../../universal/constants";
import { mapOrderRow } from "../../universal/utils/orderUtils";
import { getComponents, getRules } from "../../universal/utils/menuUtils";
import { priceOrderItems } from "../../universal/utils/priceUtils";
import { createBackendSupabase } from "../supabase";

const supabase = createBackendSupabase("zorgo-orders");

// Canonical backend order read: one nested select → mapOrderRow. Shared by
// main_service routes and the integrations engine so every backend consumer
// sees the same Order shape.
export async function fetchOrder(orderId: number): Promise<Order | null> {
	const { data, error } = await supabase
		.from("orders")
		.select(ORDER_STORE_CONSTANTS.ORDER_SELECT)
		.eq("order_id", orderId)
		.single();
	if (error || !data) return null;
	return mapOrderRow(data);
}

/** Supabase returns an embedded to-one join as an object or a one-element array. */
const one = <T>(joined: T | T[] | null): T | null =>
	(Array.isArray(joined) ? joined[0] : joined) ?? null;

/**
 * The priced menu for a set of item ids: each variant's own price, portion
 * scheme, and the rules that attach to it — at item, base-item, or category
 * level. This is the same shape `MenuStore` holds on the client, so both sides
 * feed `priceOrderItems` the same thing.
 */
export async function getPricingMenu(itemIds: number[]): Promise<ItemVariant[]> {
	if (itemIds.length === 0) return [];

	const { data } = await supabase
		.from("items")
		.select(
			"item_id, name, price, base_item_id, base_items (category_id), portion_schemes (*)",
		)
		.in("item_id", itemIds)
		.throwOnError();

	const variants = (data ?? []).map((row: any) => ({
		item_id: row.item_id,
		name: row.name,
		price: row.price,
		base_item_id: row.base_item_id,
		category_id: one<any>(row.base_items)?.category_id,
		portion_scheme: one(row.portion_schemes),
	}));

	// Rules are fetched by what they attach to, never by the ids in the payload —
	// otherwise the order still chooses which rule prices it. A null id would go
	// into the filter as the literal "null", so only real ones go in.
	const ids = <T,>(values: (T | null | undefined)[]) =>
		[...new Set(values)].filter((v): v is T => v != null);

	const [rules, components] = await Promise.all([
		getRules(
			supabase,
			ids(variants.map((v) => v.base_item_id)).map((base_item_id) => ({ base_item_id }) as BaseItem),
			ids(variants.map((v) => v.category_id)).map((category_id) => ({ category_id }) as Category),
			variants as ItemVariant[],
		),
		getComponents(supabase, itemIds),
	]);

	return variants.map(({ category_id, ...variant }) => ({
		...variant,
		components: components.filter((c) => c.item_id === variant.item_id),
		rules: rules.filter(
			(rule) =>
				rule.item_id === variant.item_id ||
				(rule.base_item_id != null && rule.base_item_id === variant.base_item_id) ||
				(rule.category_id != null && rule.category_id === category_id),
		),
	}));
}

/**
 * Rewrites an order's prices from the menu. Run this before anything reads the
 * order's money — every number the client sent is a suggestion, the base price
 * most of all.
 */
export async function repriceOrder(items: OrderItem[]): Promise<OrderItem[]> {
	const menu = await getPricingMenu([...new Set(items.map((i) => i.item_id))]);
	return priceOrderItems(items, menu);
}
