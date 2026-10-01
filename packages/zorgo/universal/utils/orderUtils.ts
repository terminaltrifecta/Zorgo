import { SupabaseClient } from "@supabase/supabase-js";
import {
	Order,
	Customer,
	OrderItem,
	OrderComponent,
	Component,
	ScalingBehavior,
	Selection,
	RuleSelection,
	Charge,
	Promotion,
	ItemVariant,
	MenuItem,
	Rule,
	RuleComponent,
	RuleItem,
} from "../interfaces";
import type { Table } from "../schemas";
import { supabase as defaultSupabase } from "./supabase";
import { addMinutes, format, isSameDay, isValid, parseISO } from 'date-fns';
import { ORDER_STORE_CONSTANTS } from '../constants';
import { apiFetch } from './api';
import { portionWeight } from './portionUtils';

export function getTableDisplay(tableNumber: number | undefined, tables: Table[]): string | null {
	if (tableNumber == null) return null;
	const table = tables.find((t) => t.table_number === tableNumber);
	return table ? (table.label || String(table.table_number)) : String(tableNumber);
}

// ─── Shared order-processing helpers ───────────────────────────────────────

const RESERVED_GUEST_PHONE_NUMBER = 0;

export function isGuestCustomer(
	customer: Partial<Customer> | null | undefined,
): boolean {
	if (!customer) return true;
	// Supabase returns the DB column as phone_number; the TS type uses phone.
	// Handle both so runtime objects from DB queries are correctly classified.
	const phone = customer.phone ?? (customer as any).phone_number;
	if (!phone) return true;
	return phone == String(RESERVED_GUEST_PHONE_NUMBER);
}

async function getGuestCustomerId(supabase: any): Promise<number> {
	const { data, error } = await supabase
		.from("customers")
		.select("customer_id")
		.eq("phone_number", RESERVED_GUEST_PHONE_NUMBER)
		.order("customer_id", { ascending: true })
		.limit(1)
		.single();

	if (error || !data?.customer_id) {
		throw error ?? new Error("Reserved guest customer was not found.");
	}
	return data.customer_id;
}

function updateAllowMarketing(customer: Customer, supabase: any) {

	if (!customer.allow_marketing) return;

	const { error } = supabase
		.from("customers")
		.update({ allow_marketing: customer.allow_marketing })
		.eq("customer_id", customer.customer_id)
		.single();

	if (error) throw error;
}

/**
 * Resolves or creates a customer record and returns their customer_id.
 * Used by both new order creation and order modification.
 */
export async function getOrCreateCustomerID(
	order: Order,
	supabase: any,
): Promise<number> {
	const customer = order.customer;

	let customerId = customer.customer_id;

	// Fast path: if we already have a customer_id, use it directly.
	// This must run before isGuestCustomer() because Supabase-fetched customer
	if (customerId) {
		updateAllowMarketing(customer, supabase);
		return customerId;
	}

	const rawPhone = customer.phone ?? (customer as any).phone_number;
	const phoneNumber = Number.parseInt(
		String(rawPhone ?? "").replace(/\D/g, ""),
		10,
	);

	if (isGuestCustomer(customer)) {
		return getGuestCustomerId(supabase);
	}

	if (phoneNumber) {
		const { data: existingCustomer, error: lookupError } = await supabase
			.from("customers")
			.select("customer_id")
			.eq("phone_number", phoneNumber)
			.maybeSingle();
		if (lookupError) throw lookupError;
		customerId = existingCustomer?.customer_id;
	}

	if (customerId) {
		supabase
			.from("customers")
			.update({ allow_marketing: customer.allow_marketing ?? false })
			.eq("customer_id", customerId)
			.then(({ error }: { error: import("@supabase/supabase-js").PostgrestError | null }) => {
				if (error)
					console.error("[CUSTOMER] Failed to update allow_marketing:", error);
			});
		return customerId;
	}

	const { data, error } = await supabase
		.from("customers")
		.insert({
			first_name: customer.first_name,
			last_name: customer.last_name,
			email: customer.email ?? null,
			phone_number: phoneNumber,
			allow_marketing: customer.allow_marketing ?? false,
		})
		.select("customer_id")
		.single();
	if (error) throw error;
	return data.customer_id;
}

function computeQuantityServings(
	itemQuantity: number,
	servingsPerItem: number,
	behavior: ScalingBehavior | null,
): number {
	if (!behavior) return servingsPerItem;
	const headcountThreshold = Number(behavior.headcount_threshold ?? 0);
	const stepInterval = Number(behavior.step_interval ?? 1);
	const startingAmount = Number(behavior.starting_amount ?? 0);
	const stepSize = Number(behavior.step_size ?? 0);
	const maximum =
		behavior.maximum == null ? Infinity : Number(behavior.maximum);

	if (itemQuantity < headcountThreshold) return 0;
	if (!Number.isFinite(stepInterval) || stepInterval <= 0) return servingsPerItem;

	const steps = Math.floor(
		(itemQuantity - headcountThreshold) / stepInterval,
	);
	const total = startingAmount + steps * stepSize;
	return parseFloat((Math.min(total, maximum) / itemQuantity).toPrecision(10));
}


export function processOrderComponents(
	items: OrderItem[],
	itemComponents: Component[],
): OrderItem[] {
	const byItemId = new Map<number, Component[]>();
	for (const ic of itemComponents) {
		if (ic.item_id == null) continue;
		const list = byItemId.get(ic.item_id) ?? [];
		list.push(ic);
		byItemId.set(ic.item_id, list);
	}

	return items.map((item) => {
		// a removal is per-section now, so group the client's rows by component
		// rather than collapsing them to a set of removed ids
		const requested = new Map<number, OrderComponent[]>();
		for (const c of item.components ?? []) {
			const list = requested.get(c.id) ?? [];
			list.push(c);
			requested.set(c.id, list);
		}

		const components: OrderComponent[] = (
			byItemId.get(item.item_id) ?? []
		).flatMap((ic) => {
			const base = {
				id: ic.id,
				name: ic.name,
				component_type_id: ic.component_type_id,
				serving_weight: ic.serving_weight,
				price_per_serving: ic.price_per_serving,
				measurement_type: ic.measurement_type,
				display_unit: ic.display_unit,
				is_base: ic.is_base ?? false,
			};
			const full = computeQuantityServings(
				item.quantity,
				ic.servings_per_item ?? 1,
				ic.behavior ?? null,
			);
			const rows = requested.get(ic.id) ?? [];
			const portioned = rows.filter((r) => r.portion);

			if (!portioned.length)
				return [
					{
						...base,
						quantity_servings: rows.some((r) => r.quantity_servings === 0)
							? 0
							: full,
					},
				];

			// mass follows the section's share, same as money does
			return portioned.map((r) => ({
				...base,
				portion: r.portion,
				quantity_servings:
					r.quantity_servings === 0 ? 0 : full * portionWeight(r.portion),
			}));
		});
		return { ...item, components };
	});
}

/**
 * Inserts order items and their junction rows (components, selected items,
 * selected components) for the given orderId.
 */
export async function insertOrderItems(
	orderId: number,
	items: OrderItem[],
	supabase: any,
): Promise<void> {
	if (items.length === 0) return;

	const { data: insertedItems, error: itemsError } = await supabase
		.from("order_items")
		.insert(
			items.map((item) => ({
				order_id: orderId,
				item_id: item.item_id,
				quantity: item.quantity,
				price_at_order: item.price,
				comments: item.comments || null,
				applied_promo_id: item.applied_promo_id ?? null,
				discount_amount: item.discount_amount ?? 0,
			})),
		)
		.select("order_item_id");

	if (itemsError) throw itemsError;

	const components: any[] = [];
	const selectedItems: any[] = [];
	const selectedComponents: any[] = [];

	for (let i = 0; i < items.length; i++) {
		const item = items[i];
		if (!item) continue;
		const orderItemId = insertedItems[i].order_item_id;

		for (const component of item.components ?? []) {
			components.push({
				order_item_id: orderItemId,
				component_id: component.id,
				quantity_servings: component.quantity_servings,
				is_base: component.is_base,
				portion: component.portion ?? null,
			});
		}

		for (const rule of item.selections ?? []) {
			for (const selection of rule.selections ?? []) {
				if (selection.type === "item") {
					selectedItems.push({
						order_item_id: orderItemId,
						rule_id: rule.rule_id ?? 0,
						item_id: selection.id,
						quantity: selection.quantity,
						upcharge_price: selection.upcharge,
						portion: selection.portion ?? null,
					});
				} else if (selection.type === "component") {
					selectedComponents.push({
						order_item_id: orderItemId,
						rule_id: rule.rule_id ?? 0,
						component_id: selection.id,
						quantity: selection.quantity,
						upcharge_price: selection.upcharge,
						portion: selection.portion ?? null,
					});
				}
			}
		}
	}

	await Promise.all([
		components.length > 0
			? supabase.from("order_item_components").insert(components).throwOnError()
			: Promise.resolve(),
		selectedItems.length > 0
			? supabase
				.from("order_item_selected_items")
				.insert(selectedItems)
				.throwOnError()
			: Promise.resolve(),
		selectedComponents.length > 0
			? supabase
				.from("order_item_selected_components")
				.insert(selectedComponents)
				.throwOnError()
			: Promise.resolve(),
	]);
}

/**
 * Sets applied_promo_id on items eligible for the given promotion.
 * Used by the personalization service and cart hydration (setCartFromURL)
 * to embed item-level promos into cart data without hitting the DB again.
 * Category-targeted promos are applied optimistically — the backend validates.
 */
export function applyPromoToCartItems(
	items: OrderItem[],
	promo: Promotion,
): OrderItem[] {
	return items.map((item) => {
		const eligible =
			!promo.discount_target_type ||
			(promo.discount_target_type === "item" &&
				item.base_item_id != null &&
				promo.discount_target_ids?.includes(item.base_item_id)) ||
			(promo.discount_target_type === "item_variant" &&
				promo.discount_target_ids?.includes(item.item_id)) ||
			(promo.discount_target_type === "category" &&
				promo.discount_target_ids?.includes(item.category_id));
		return eligible ? { ...item, applied_promo_id: promo.id } : item;
	});
}

/** How an order is referred to anywhere a human reads it: the code if it has one, else the id. */
export function orderRef(order: Pick<Order, "order_code" | "order_id">): string {
	return order.order_code ?? String(order.order_id);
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
			return "";
	}
}

export function getOrderType(typeId: number): string {
	switch (typeId) {
		case ORDER_STORE_CONSTANTS.ORDER_TYPE.DINE_IN:
			return "Dine In";
		case ORDER_STORE_CONSTANTS.ORDER_TYPE.TAKEOUT:
			return "To Go";
		case ORDER_STORE_CONSTANTS.ORDER_TYPE.DELIVERY:
			return "Delivery";
		default:
			return "";
	}
}

/** Loose on purpose: callers pass either `Order` or the zod `OrderConfig`, which differ. */
interface OrderTimingFields {
	type_id?: number | null;
	time_placed: Date | string;
	time_requested?: Date | string | null;
}

/**
 * Explicit requested time wins; otherwise quote from placement, longer for delivery.
 *
 * `deliveryMinutes` comes from the franchise's delivery config. Passed in rather than
 * read here so this stays pure — callers with store access should supply it.
 */
export function getOrderDueTime(
	order: OrderTimingFields,
	deliveryMinutes?: number | null,
): Date {
	if (order.time_requested) {
		const requested = new Date(order.time_requested);
		if (isValid(requested)) return requested;
	}
	return addMinutes(
		new Date(order.time_placed),
		order.type_id === ORDER_STORE_CONSTANTS.ORDER_TYPE.DELIVERY
			? (deliveryMinutes ?? ORDER_STORE_CONSTANTS.DELIVERY_PREP_MINUTES)
			: ORDER_STORE_CONSTANTS.DEFAULT_PREP_MINUTES,
	);
}

/** "4:30 PM" for a time on `now`'s day, "Thu 10/2 4:30 PM" otherwise — a scheduled order must never read as today's. */
export function formatDueTime(due: Date, now: Date = new Date()): string {
	return format(due, isSameDay(due, now) ? "h:mm a" : "EEE M/d h:mm a");
}

const EARTH_RADIUS_MILES = 3958.8;
const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

export interface Coordinates {
	lat: number;
	lng: number;
}

/** Great-circle distance in miles. */
export function distanceInMiles(from: Coordinates, to: Coordinates): number {
	const dLat = toRadians(to.lat - from.lat);
	const dLng = toRadians(to.lng - from.lng);
	const a =
		Math.sin(dLat / 2) ** 2 +
		Math.cos(toRadians(from.lat)) *
			Math.cos(toRadians(to.lat)) *
			Math.sin(dLng / 2) ** 2;
	return EARTH_RADIUS_MILES * 2 * Math.asin(Math.sqrt(a));
}

// ponytail: straight-line distance, not driving distance. Always <= road distance, so
// this only ever over-accepts near the boundary — never wrongly rejects a valid address.
// Upgrade path if that slack matters: routes/distance-matrix.ts already proxies Google
// Distance Matrix and accepts "lat,lng" strings.
export function isWithinDeliveryRadius(
	from: Coordinates,
	to: Coordinates,
	maxMiles: number,
): boolean {
	return distanceInMiles(from, to) <= maxMiles;
}

export async function getOrder(
	orderId: number,
	supabaseOverride?: SupabaseClient,
): Promise<Order | null> {
	try {
		// allow for a custom supabase client to be passed (one with a service role key)
		const supabase = supabaseOverride || defaultSupabase;

		// 1. Fetch the main order
		const { data: orderData, error: orderError } = await supabase
			.from("orders")
			.select("*, locations(name)")
			.eq("order_id", orderId)
			.single();

		console.log(
			"order data being fetched from orderUtils.ts",
			JSON.stringify(orderData),
		);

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
				"*, items(name, base_item_id, base_items(category_id, categories(name, is_catering)))",
			)
			.eq("order_id", orderId);

		if (orderItemsError) {
			console.error("[ORDER] Failed to fetch order items:", orderItemsError);
			throw orderItemsError;
		}

		// 4. Fetch all order item components, selected items, and selected components in parallel
		const orderItemIds = (orderItemsData || []).map(
			(item: any) => item.order_item_id,
		);

		const [componentsResult, selectedItemsResult, selectedComponentsResult] =
			await Promise.all([
				supabase
					.from("order_item_components")
					.select("*, components(id, name, component_type_id, serving_weight, measurement_type, display_unit)")
					.in("order_item_id", orderItemIds),
				supabase
					.from("order_item_selected_items")
					.select("*, items(name, item_components(servings_per_item, behavior_id, component_quantity_behaviors(headcount_threshold, starting_amount, step_size, step_interval, maximum), components(id, name, component_type_id, serving_weight, measurement_type, display_unit))), item_rules(group_name)")
					.in("order_item_id", orderItemIds),
				supabase
					.from("order_item_selected_components")
					.select("*, components(id, name, component_type_id, serving_weight, measurement_type, display_unit), item_rules(group_name)")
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
			const directComponents: OrderComponent[] = componentsRaw.map((comp: any) => ({
				id: comp.component_id,
				name: comp.components?.name || "",
				component_type_id: comp.components?.component_type_id || 0,
				serving_weight: comp.components?.serving_weight,
				measurement_type: comp.components?.measurement_type,
				display_unit: comp.components?.display_unit,
				quantity_servings: comp.quantity_servings,
				is_base: comp.is_base,
				// Selected by ORDER_SELECT and dropped here, so a refetched order
				// lost its sections.
				portion: comp.portion ?? null,
			}));

			// Build selections from selected items and components
			const selectedItems = selectedItemsByOrderItem.get(orderItemId) || [];

			// Merge in components contributed by item-type selections (e.g. Greek Salad → Greek Dressing).
			// quantity_servings is stored as a per-selection-unit amount so getOrderComponentBreakdown
			// can multiply by item.quantity (guest count) to get the total, same as direct components.
			const fromSelectedItems: OrderComponent[] = selectedItems.flatMap((si: any) =>
				(si.items?.item_components ?? []).map((ic: any) => ({
					id: ic.components?.id,
					name: ic.components?.name || "",
					component_type_id: ic.components?.component_type_id || 0,
					serving_weight: ic.components?.serving_weight,
					measurement_type: ic.components?.measurement_type,
					display_unit: ic.components?.display_unit,
					quantity_servings:
						(si.quantity ?? 1) *
						computeQuantityServings(
							item.quantity,
							ic.servings_per_item ?? 1,
							ic.component_quantity_behaviors ?? null,
						),
					is_base: false,
				})),
			);

			const mergedComponentMap = new Map<number, OrderComponent>();
			for (const c of [...directComponents, ...fromSelectedItems]) {
				const existing = mergedComponentMap.get(c.id);
				if (existing) {
					existing.quantity_servings += c.quantity_servings;
				} else {
					mergedComponentMap.set(c.id, { ...c });
				}
			}
			const components = Array.from(mergedComponentMap.values());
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
					component_type_id: selComp.components?.component_type_id,
					serving_weight: selComp.components?.serving_weight,
					measurement_type: selComp.components?.measurement_type,
					display_unit: selComp.components?.display_unit,
				});
			}

			const selections: RuleSelection[] = Array.from(
				selectionsByRule.entries(),
			).map(([rule_id, data]) => ({
				rule_id,
				group_name: data.group_name,
				selections: data.selections,
			}));

			return {
				item_id: item.item_id,
				base_item_id: item.items?.base_item_id,
				order_item_id: orderItemId,
				status: item.status ?? undefined,
				name: item.items?.name || "",
				quantity: item.quantity,
				price: item.price_at_order,
				comments: item.comments,
				category_id: item.items?.base_items?.category_id,
				category_name: item.items?.base_items?.categories?.name,
				is_catering: item.items?.base_items?.categories?.is_catering || false,
				applied_promo_id: item.applied_promo_id ?? undefined,
				discount_amount: item.discount_amount ?? 0,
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
			created_at: charge.created_at ? new Date(charge.created_at) : undefined,
			refunded_at: charge.refunded_at
				? new Date(charge.refunded_at)
				: undefined,
		}));

		const order: Order = {
			order_id: orderData.order_id,
			customer,
			location_id: orderData.location_id,
			location_name: orderData.locations?.name,
			method_id: orderData.order_method,
			type_id: orderData.order_type_id,
			time_placed: new Date(orderData.time_placed),
			time_requested: orderData.time_requested,
			items,
			order_status: orderData.order_status,
			charges: charges || [],
			subtotal: orderData.subtotal,
			total: orderData.total,
			tax: orderData.tax,
			service_fee: orderData.service_fee,
			delivery_fee: orderData.delivery_fee ?? undefined,
			delivery_address: orderData.delivery_address ?? undefined,
			delivery_lat: orderData.delivery_lat ?? null,
			delivery_lng: orderData.delivery_lng ?? null,
			discount: orderData.discount,
			promo_code: orderData.promo_code,
			revision: orderData.revision ?? 1,
			updated_at: orderData.updated_at
				? new Date(orderData.updated_at)
				: undefined,
			order_code: orderData.order_code,
			is_catering: orderData.is_catering,
		};

		console.log(`[ORDER] Successfully retrieved order ${orderId}`);
		return order;
	} catch (error) {
		console.error(`[ORDER] Failed to get order ${orderId}:`, error);
		throw new Error(`Failed to retrieve order: ${error}`);
	}
}

export async function updateOrder(
	orderId: number,
	fields: Partial<Order>,
	supabase: SupabaseClient,
): Promise<void> {
	const { error } = await supabase
		.from("orders")
		.update(fields)
		.eq("order_id", orderId);
	if (error) throw error;
}

export function createOrderItemFromVariant(
	variant: ItemVariant,
	parent: MenuItem,
): OrderItem {
	return {
		item_id: variant.item_id,
		base_item_id: parent.base_item_id,
		category_id: parent.category_id,
		name: variant.name,
		quantity: 1,
		price: variant.price,
		components: (variant.components ?? []).map((c) => ({
			...c,
			quantity_servings: c.servings_per_item ?? 1,
		})) as OrderComponent[],
		selections: [],
		comments: "",
	};
}

export function getRemovedComponents(orderItem: OrderItem): OrderComponent[] {
	const removedComponents = (orderItem.components || []).filter(
		(component: any) => component.quantity_servings <= 0,
	);

	return removedComponents;
}

export function isOrderItemValid(
	item: OrderItem,
	variant: ItemVariant,
): boolean {
	return (variant.rules ?? []).every((rule) => {
		if (rule.min_selection === 0) return true;
		const count =
			item.selections
				?.find((s) => s.rule_id === rule.rule_id)
				?.selections.reduce((acc, s) => acc + s.quantity, 0) ?? 0;
		return count >= rule.min_selection;
	});
}

export function getRuleSelectionMessage(rule: Rule): string {
	const { max_selection: max, min_selection: min } = rule;
	const hasMax = max != null && max !== Infinity;
	const included = rule.included_quantity ?? 0;

	const choose = !hasMax
		? min > 0 ? `Choose at least ${min}` : "Choose any"
		: min === max
			? `Choose ${min}`
			: min > 0
				? `Choose ${min} to ${max}`
				: `Choose up to ${max}`;

	return included > 0 ? `${choose}. ${included} included` : choose;
}

export function toggleRuleSelection(
	item: OrderItem,
	rule: Rule,
	option: RuleComponent | RuleItem,
	type: "component" | "item",
): OrderItem {
	const id =
		type === "component"
			? (option as RuleComponent).component_id
			: (option as RuleItem).item_id;

	const currentSelections = item.selections ?? [];
	const existingRuleSelection = currentSelections.find(
		(s) => s.rule_id === rule.rule_id,
	);
	const isAlreadySelected = existingRuleSelection?.selections.some(
		(sel) => sel.id === id && sel.type === type,
	);

	if (isAlreadySelected) {
		return {
			...item,
			selections: currentSelections
				.map((rs) =>
					rs.rule_id === rule.rule_id
						? {
							...rs,
							selections: rs.selections.filter(
								(sel) => !(sel.id === id && sel.type === type),
							),
						}
						: rs,
				)
				.filter((rs) => rs.selections.length > 0),
		};
	}

	const currentCount =
		existingRuleSelection?.selections.reduce((t, s) => t + s.quantity, 0) ?? 0;
	if (rule.max_selection != null && currentCount >= rule.max_selection) {
		return item;
	}

	const newSelection: Selection = {
		id,
		quantity: 1,
		type,
		upcharge: option.upcharge_price || 0,
		name: option.name,
	};

	if (existingRuleSelection) {
		return {
			...item,
			selections: currentSelections.map((rs) =>
				rs.rule_id === rule.rule_id
					? { ...rs, selections: [...rs.selections, newSelection] }
					: rs,
			),
		};
	}

	return {
		...item,
		selections: [
			...currentSelections,
			{
				rule_id: rule.rule_id!,
				group_name: rule.group_name,
				selections: [newSelection],
			},
		],
	};
}

export function toggleOrderItemComponent(
	item: OrderItem,
	componentId: number,
	originalQuantity: number,
): OrderItem {
	return {
		...item,
		components: item.components?.map((c) =>
			c.id === componentId
				? {
					...c,
					quantity_servings: c.quantity_servings > 0 ? 0 : originalQuantity,
				}
				: c,
		),
	};
}

export function groupSelectionsByName(item: OrderItem): Record<string, string> {
	if (!item.selections) return {};
	return item.selections.reduce<Record<string, string>>(
		(acc, ruleSelection) => {
			acc[ruleSelection.group_name ?? ""] = ruleSelection.selections
				.map((s) => s.name)
				.join(", ");
			return acc;
		},
		{},
	);
}

// ─── Order row mapping helpers (shared with OrderStore) ────────────────────

/** Converts various date formats to Date, or undefined if invalid. */
export function toDate(dateValue: any): Date | undefined {
	const parsedDate =
		dateValue instanceof Date
			? dateValue
			: typeof dateValue === 'string'
				? parseISO(dateValue)
				: new Date(dateValue);
	return isValid(parsedDate) ? parsedDate : undefined;
}

/**
 * The recipe behind an item-type selection (a Rice Pilaf Tray add-on brings Rice),
 * as a per-guest, per-selection-unit amount — `getOrderComponentBreakdown` scales it
 * by the selection's quantity and the headcount, the same convention base components
 * on the line already follow.
 */
function selectedItemComponents(
	itemData: any,
	itemQuantity: number,
): OrderComponent[] | undefined {
	const recipe = itemData?.item_components ?? [];
	if (!recipe.length) return undefined;

	return recipe
		.filter((ic: any) => ic.components?.id != null)
		.map((ic: any) => ({
			id: ic.components.id,
			name: ic.components.name ?? '',
			component_type_id: ic.components.component_type_id ?? 0,
			serving_weight: ic.components.serving_weight ?? undefined,
			measurement_type: ic.components.measurement_type ?? undefined,
			display_unit: ic.components.display_unit ?? undefined,
			quantity_servings: computeQuantityServings(
				itemQuantity,
				Number(ic.servings_per_item ?? 1),
				ic.component_quantity_behaviors ?? null,
			),
		}));
}

/**
 * Groups flat selection rows by rule_id + group_name.
 *
 * `itemQuantity` is the line's guest count: an item-type selection carries its own
 * recipe, and behaviour-scaled components (one tray per twelve guests) can only be
 * resolved against the headcount.
 */
function groupRuleSelections(
	selectionRows: any[] = [],
	type: 'component' | 'item',
	itemQuantity = 1,
): RuleSelection[] {
	const grouped: Record<string, RuleSelection> = {};
	selectionRows.forEach((selectionRow) => {
		const key = `${selectionRow.rule_id ?? 0}:${selectionRow.item_rules?.group_name ?? ''}`;
		if (!grouped[key]) {
			grouped[key] = {
				rule_id: selectionRow.rule_id ?? 0,
				group_name: selectionRow.item_rules?.group_name ?? '',
				selections: [],
			};
		}

		const selectionData =
			type === 'component' ? selectionRow.components : selectionRow.items;
		if (Array.isArray(selectionData)) {
			grouped[key].selections.push(
				...selectionData.map((selection: any) => ({
					type,
					id: selection.id ?? selection.item_id,
					quantity: selection.quantity,
					name: selection.name,
					upcharge: selection.upcharge,
				})),
			);
		} else if (selectionData && typeof selectionData === 'object') {
			const base = {
				type,
				id:
					type === 'component'
						? (selectionData.id ?? selectionRow.component_id)
						: (selectionData.item_id ??
							selectionRow.item_id ??
							selectionData.id),
				quantity: selectionRow.quantity ?? 1,
				name: selectionData.name ?? '',
				upcharge: selectionRow.upcharge_price ?? 0,
				portion: selectionRow.portion ?? null,
			};
			grouped[key].selections.push(
				type === 'component'
					? {
						...base,
						component_type_id: selectionData.component_type_id,
						serving_weight: selectionData.serving_weight,
						measurement_type: selectionData.measurement_type,
						display_unit: selectionData.display_unit,
					} as Selection
					: {
						...base,
						components: selectedItemComponents(selectionData, itemQuantity),
					} as Selection,
			);
		}
	});
	return Object.values(grouped);
}

/** Maps a joined order_items row (from ORDER_SELECT) to an OrderItem. */
export function mapOrderItem(orderItemRow: any): OrderItem {
	const itemData = Array.isArray(orderItemRow.items)
		? orderItemRow.items[0]
		: orderItemRow.items;
	const baseItems = Array.isArray(itemData?.base_items)
		? itemData?.base_items[0]
		: itemData?.base_items;
	const categories = Array.isArray(baseItems?.categories)
		? baseItems?.categories[0]
		: baseItems?.categories;

	// Every row, positive and zero alike: a zero is a removal, a positive one is
	// what is actually on the item (or on one of its sections). Surfaces decide
	// which they print — the name here is always the plain component name.
	const components = (orderItemRow.order_item_components || []).map(
		(component: any) =>
			({
				id: component.component_id,
				quantity_servings: Number(component.quantity_servings ?? 0),
				is_base: component.is_base,
				portion: component.portion ?? null,
				name: component.components?.name ?? component.name ?? '',
				component_type_id:
					component.components?.component_type_id ?? component.component_type_id,
				serving_weight: component.components?.serving_weight ?? component.serving_weight,
				measurement_type:
					component.components?.measurement_type ?? component.measurement_type,
				display_unit: component.components?.display_unit ?? component.display_unit,
			}) as OrderComponent,
	);

	return {
		order_item_id: orderItemRow.order_item_id,
		item_id: orderItemRow.item_id,
		status: orderItemRow.status ?? undefined,
		name: itemData?.name || '',
		price: orderItemRow.price_at_order || itemData?.price,
		quantity: orderItemRow.quantity,
		base_item_id: itemData.base_items.base_item_id,
		comments: orderItemRow.comments,
		category_id: categories?.category_id,
		category_name: categories?.name,
		is_catering: categories?.is_catering ?? false,
		per_person: baseItems?.per_person ?? undefined,
		applied_promo_id: orderItemRow.applied_promo_id ?? undefined,
		discount_amount: orderItemRow.discount_amount ?? 0,
		portion_scheme:
			(Array.isArray(itemData?.portion_schemes)
				? itemData?.portion_schemes[0]
				: itemData?.portion_schemes) ?? null,
		components,
		selections: [
			...groupRuleSelections(orderItemRow.order_item_selected_components, 'component'),
			...groupRuleSelections(
				orderItemRow.order_item_selected_items,
				'item',
				orderItemRow.quantity,
			),
		],
	} as OrderItem;
}

/** Maps a joined orders row (from ORDER_SELECT) to an Order. */
export function mapOrderRow(orderRow: any): Order {
	const customer = orderRow.customers;
	const placedAt = orderRow.time_placed;
	const items = (orderRow.order_items || []).map(mapOrderItem);
	const charges = (orderRow.charges || []).map((charge: any) => ({ ...charge }));
	const meta = orderRow.meta ?? {};

	// Guest orders with a typed name stash it in meta.name_override on insert;
	// surface it here so every UI keeps reading customer.first_name/last_name.
	// Guests only — a real linked customer always shows its own name, so a stale/garbage
	// override can't mask "gio mandwee" as "Customer Customer". Only touches the name string.
	const nameOverride: string | undefined = isGuestCustomer(customer)
		? meta.name_override
		: undefined;
	const [overrideFirst, ...overrideRest] = (nameOverride ?? '').trim().split(/\s+/);
	const overrideLast = overrideRest.join(' ');

	return {
		order_id: orderRow.order_id,
		customer: {
			customer_id: customer?.customer_id,
			first_name: nameOverride ? overrideFirst : (customer?.first_name || ''),
			last_name: nameOverride ? overrideLast : (customer?.last_name || ''),
			phone: customer?.phone_number?.toString() || '',
			email: customer?.email,
		},
		location_id: orderRow.location_id,
		location_name: orderRow.locations?.name,
		method_id: orderRow.order_method,
		type_id: orderRow.order_type_id,
		time_placed: placedAt ?? new Date(),
		time_requested: orderRow.time_requested,
		order_status: orderRow.order_status ?? 0,
		subtotal: orderRow.subtotal ?? undefined,
		total: orderRow.total ?? undefined,
		tax: orderRow.tax ?? undefined,
		order_code: orderRow.order_code ?? undefined,
		service_fee: orderRow.service_fee ?? undefined,
		delivery_fee: orderRow.delivery_fee ?? undefined,
		delivery_address: orderRow.delivery_address ?? undefined,
		delivery_lat: orderRow.delivery_lat ?? null,
		delivery_lng: orderRow.delivery_lng ?? null,
		discount: orderRow.discount ?? undefined,
		items,
		promo_code: orderRow.promo_code,
		charges,
		revision: orderRow.revision ?? 1,
		updated_at: orderRow.updated_at ?? undefined,
		table_number: orderRow.table_number ?? undefined,
		is_catering: orderRow.is_catering ?? false,
		meta: {
			...meta,
			is_catering: orderRow.is_catering ?? false,
		},
	};
}

/**
 * Fetches recent orders for a customer via the backend API.
 * Scoped to the authenticated device's franchise by the server.
 * Returns an empty array on error.
 */
export async function getCustomerOrders(
	customerId: number,
	options: { franchiseId: number; limit?: number },
): Promise<Order[]> {
	const params = new URLSearchParams({
		customerId: String(customerId),
		franchiseId: String(options.franchiseId),
	});
	if (options.limit != null) params.set("limit", String(options.limit));

	const res = await apiFetch(`/orders?${params}`);
	if (!res.ok) return [];

	const data: { orders: Order[] } = await res.json();
	return data.orders ?? [];
}
