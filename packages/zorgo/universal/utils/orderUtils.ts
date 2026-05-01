import { SupabaseClient } from "@supabase/supabase-js";
import {
	Order,
	Customer,
	OrderItem,
	OrderComponent,
	Selection,
	RuleSelection,
	Charge,
} from "../interfaces";
import { supabase as defaultSupabase } from "./supabase";

/**
 * Filters items to the current version. 
 * If includeRemoved is true, it returns all items for that version (for audit trails).
 * Otherwise, it filters out items with change_type 'removed'.
 */
export function getCurrentVersionItems(
	items: OrderItem[],
	versionCode: number,
	options?: { includeRemoved?: boolean },
): OrderItem[] {
	const includeRemoved = options?.includeRemoved ?? false;
	const targetVersion = Number(versionCode) || 1;

	return items.filter((item) => {
		const itemVersion = Number(item.version_code) || 1;
		if (itemVersion !== targetVersion) return false;
		if (!includeRemoved && item.change_type === "removed") return false;
		return true;
	});
}

export function getOrderMethod(methodId: number): string {
	switch (methodId) {
		case 1:
			return "Kiosk";
		case 2:
			return "Website";
		case 3:
			return "POS";
		default:
			return ""
	}
}

export async function getOrder(
	orderId: number,
	supabaseOverride?: SupabaseClient
): Promise<Order | null> {
	try {
		// allow for a custom supabase client to be passed (one with a service role key)
		const supabase = supabaseOverride || defaultSupabase;

		// 1. Fetch the main order
		const { data: orderData, error: orderError } = await supabase
			.from("orders")
			.select("*")
			.eq("order_id", orderId)
			.single()

		console.log("order data being fetched from orderUtils.ts", JSON.stringify(orderData));

		if (orderError || !orderData) {
			console.log(`[ORDER] Order ${orderId} not found`);
			return null;
		}

		// 2. Fetch customer
		const { data: customerData, error: customerError } = await supabase
			.from("customers")
			.select("*")
			.eq("customer_id", orderData.customer_id)
			.single();

		if (customerError) {
			console.error("[ORDER] Failed to fetch customer:", customerError);
			throw customerError;
		}

		const customer: Customer = {
			customer_id: customerData.customer_id,
			first_name: customerData.first_name,
			last_name: customerData.last_name,
			phone: String(customerData.phone_number),
			email: customerData.email,
		};

		// 3. Fetch order items
		const { data: orderItemsData, error: orderItemsError } = await supabase
			.from("order_items")
			.select(
				"*, items(name, base_item_id, base_items(category_id, categories(name, is_catering)))"
			)
			.eq("order_id", orderId);

		if (orderItemsError) {
			console.error("[ORDER] Failed to fetch order items:", orderItemsError);
			throw orderItemsError;
		}

		// 4. Fetch all order item components, selected items, and selected components in parallel
		const orderItemIds = (orderItemsData || []).map(
			(item: any) => item.order_item_id
		);

		const [componentsResult, selectedItemsResult, selectedComponentsResult] =
			await Promise.all([
				supabase
					.from("order_item_components")
					.select(
						"*, components(id, name, component_type_id, serving_weight)"
					)
					.in("order_item_id", orderItemIds),
				supabase
					.from("order_item_selected_items")
					.select("*, items(name), item_rules(group_name)")
					.in("order_item_id", orderItemIds),
				supabase
					.from("order_item_selected_components")
					.select("*, components(id, name), item_rules(group_name)")
					.in("order_item_id", orderItemIds),
			]);

		if (componentsResult.error) throw componentsResult.error;
		if (selectedItemsResult.error) throw selectedItemsResult.error;
		if (selectedComponentsResult.error) throw selectedComponentsResult.error;

		// Group components and selections by order_item_id
		const componentsByOrderItem = new Map<number, any[]>();
		for (const comp of componentsResult.data || []) {
			const list = componentsByOrderItem.get(comp.order_item_id) || [];
			list.push(comp);
			componentsByOrderItem.set(comp.order_item_id, list);
		}

		const selectedItemsByOrderItem = new Map<number, any[]>();
		for (const sel of selectedItemsResult.data || []) {
			const list = selectedItemsByOrderItem.get(sel.order_item_id) || [];
			list.push(sel);
			selectedItemsByOrderItem.set(sel.order_item_id, list);
		}

		const selectedComponentsByOrderItem = new Map<number, any[]>();
		for (const sel of selectedComponentsResult.data || []) {
			const list = selectedComponentsByOrderItem.get(sel.order_item_id) || [];
			list.push(sel);
			selectedComponentsByOrderItem.set(sel.order_item_id, list);
		}

		// 5. Build order items with their components and selections
		const items: OrderItem[] = (orderItemsData || []).map((item: any) => {
			const orderItemId = item.order_item_id;

			// Build components array
			const componentsRaw = componentsByOrderItem.get(orderItemId) || [];
			const components: OrderComponent[] = componentsRaw.map((comp: any) => ({
				id: comp.component_id,
				name: comp.components?.name || "",
				component_type_id: comp.components?.component_type_id || 0,
				price_per_serving: comp.components?.price_per_serving,
				serving_weight: comp.components?.serving_weight,
				quantity_servings: comp.quantity_servings,
				is_base: comp.is_base,
			}));

			// Build selections from selected items and components
			const selectedItems = selectedItemsByOrderItem.get(orderItemId) || [];
			const selectedComponents =
				selectedComponentsByOrderItem.get(orderItemId) || [];

			// Group selections by rule_id
			const selectionsByRule = new Map<
				number,
				{ group_name: string; selections: Selection[] }
			>();

			for (const selItem of selectedItems) {
				const ruleId = selItem.rule_id;
				if (!selectionsByRule.has(ruleId)) {
					selectionsByRule.set(ruleId, {
						group_name: selItem.item_rules?.group_name || "",
						selections: [],
					});
				}
				selectionsByRule.get(ruleId)!.selections.push({
					type: "item",
					id: selItem.item_id,
					quantity: selItem.quantity,
					upcharge: selItem.upcharge_price || 0,
					name: selItem.items?.name || "",
				});
			}

			for (const selComp of selectedComponents) {
				const ruleId = selComp.rule_id;
				if (!selectionsByRule.has(ruleId)) {
					selectionsByRule.set(ruleId, {
						group_name: selComp.item_rules?.group_name || "",
						selections: [],
					});
				}
				selectionsByRule.get(ruleId)!.selections.push({
					type: "component",
					id: selComp.component_id,
					quantity: selComp.quantity,
					upcharge: selComp.upcharge_price || 0,
					name: selComp.components?.name || "",
				});
			}

			const selections: RuleSelection[] = Array.from(
				selectionsByRule.entries()
			).map(([rule_id, data]) => ({
				rule_id,
				group_name: data.group_name,
				selections: data.selections,
			}));

			return {
				item_id: item.item_id,
				base_item_id: item.items?.base_item_id,
				order_item_id: orderItemId,
				version_code: Number(item.version_code) || 1,
				lineage_code:
					item.lineage_code != null
						? String(item.lineage_code)
						: `legacy-${orderItemId}`,
				change_type: item.change_type || "unchanged",
				name: item.items?.name || "",
				quantity: item.quantity,
				price: item.price_at_order,
				comments: item.comments,
				category_id: item.items?.base_items?.category_id,
				category_name: item.items?.base_items?.categories?.name,
				is_catering: item.items?.base_items?.categories?.is_catering || false,
				components: components || undefined,
				selections: selections || undefined,
			};
		});

		const { data: chargesData, error: chargesError } = await supabase
			.from("charges")
			.select("*")
			.eq("order_id", orderId);

		if (chargesError) {
			console.error("[ORDER] Failed to fetch charges:", chargesError);
			throw chargesError;
		}

		const charges: Charge[] = (chargesData || []).map((charge: any) => ({
			...charge,
			version_code: Number(charge.version_code) || 1,
			created_at: charge.created_at ? new Date(charge.created_at) : undefined,
			refunded_at: charge.refunded_at ? new Date(charge.refunded_at) : undefined,
		}));

		const orderVersion = Number(orderData.version_code) || 1;
		const currentItems = getCurrentVersionItems(items, orderVersion, { includeRemoved: false });

		const order: Order = {
			order_id: orderData.order_id,
			customer,
			location_id: orderData.location_id,
			method_id: orderData.order_method,
			type_id: orderData.order_type_id,
			time_placed: new Date(orderData.time_placed),
			time_requested: orderData.time_requested,
			items: currentItems,
			versioned_items: items,
			order_status: orderData.order_status,
			charges: charges || [],
			versioned_charges: charges || [],
			subtotal: orderData.subtotal,
			total: orderData.total,
			tax: orderData.tax,
			service_fee: orderData.service_fee,
			discount: orderData.discount,
			promo_code: orderData.promo_code,
			revision: orderData.revision ?? 1,
			version_code: orderVersion,
			updated_at: orderData.updated_at ? new Date(orderData.updated_at) : undefined,
		};

		console.log(`[ORDER] Successfully retrieved order ${orderId}`);
		return order;
	} catch (error) {
		console.error(`[ORDER] Failed to get order ${orderId}:`, error);
		throw new Error(`Failed to retrieve order: ${error}`);
	}
}

export async function getOrderCharges(orderId: number, supabaseOverride?: SupabaseClient): Promise<Charge[]> {
	try {
		const supabase = supabaseOverride || defaultSupabase;

		const { data: chargesData, error: chargesError } = await supabase
			.from("charges")
			.select("*")
			.eq("order_id", orderId);

		if (chargesError) {
			console.error("[ORDER] Failed to fetch charges:", chargesError);
			throw chargesError;
		}

		return chargesData || [];
	} catch (error) {
		console.error("[ORDER] Failed to get charges:", error);
		throw new Error(`Failed to retrieve charges: ${error}`);
	}
}


export async function getOrderRow(orderId: number, supabaseOverride?: SupabaseClient): Promise<Order> {
	try {
		const supabase = supabaseOverride || defaultSupabase;

		const { data: orderData, error: orderError } = await supabase
			.from("orders")
			.select("*")
			.eq("order_id", orderId)
			.single();

		if (orderError) {
			console.error("[ORDER] Failed to fetch order row:", orderError);
			throw orderError;
		}

		return orderData;
	} catch (error) {
		console.error("[ORDER] Failed to get order row:", error);
		throw new Error(`Failed to retrieve order row: ${error}`);
	}
}

