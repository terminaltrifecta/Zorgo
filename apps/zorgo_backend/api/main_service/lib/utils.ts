/**
 * Zorgo utility functions organized by operation type
 * Consolidates all business logic and utility functions in one place
 */

import Stripe from "stripe";
import { v4 as uuidv4 } from "uuid";
import { addMinutes } from "date-fns";
import { createHmac } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { redis, supabase } from "./clients";
import {
	Component,
	Customer,
	Order,
	OrderItem,
	OrderComponent,
	RuleSelection,
	Selection,
	Promotion,
	calculatePromoDiscount,
	getOrderCharges,
} from "@zorgo/universal";
import { resend } from "./clients";
import { render } from "@react-email/render";
import OrderConfirmationEmail from "./OrderConfirmationEmail";
import { ItemVariant, SelectedComponent, SelectedItem } from "@zorgo/universal";
import { Charge } from "@zorgo/universal/interfaces";
import { getOrderRow } from "@zorgo/universal/utils/orderUtils";
import { trackServerInteraction } from "@zorgo/backend";
import {
	CHECKOUT_MARKETING_CHANNELS,
	getFranchiseIdForLocation,
	upsertMarketingConsent,
} from "@zorgo/backend/messaging";
import { SignJWT } from "jose";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

// === DATABASE OPERATIONS ===

export async function getStripeAccountIdForLocation(
	locationId: number,
): Promise<string> {
	try {
		console.log(
			`[STRIPE] Fetching Stripe account for location ID: ${locationId}`,
		);

		const { data: locationData, error: locationError } = await supabase
			.from("locations")
			.select("stripe_account_id")
			.eq("location_id", locationId)
			.single();

		if (locationError) {
			console.error(`[STRIPE] Database error:`, locationError);
			throw locationError;
		}

		if (!locationData) {
			console.error(`[STRIPE] No location found with ID: ${locationId}`);
			throw new Error(
				`Location not found for ID: ${locationId}. Please check if this location exists in the database.`,
			);
		}

		if (!locationData.stripe_account_id) {
			console.error(
				`[STRIPE] Location ${locationId} exists but has no stripe_account_id`,
			);
			throw new Error(
				`Location ${locationId} exists but has no Stripe account configured. Please set up the Stripe account for this location.`,
			);
		}

		console.log(
			`[STRIPE] Found Stripe account ID: ${locationData.stripe_account_id}`,
		);
		return locationData.stripe_account_id;
	} catch (err: any) {
		console.error(
			`[STRIPE] Error fetching Stripe Account ID for location ${locationId}:`,
			err.message,
		);
		throw new Error(`Failed to fetch Stripe account ID - ${err.message}`);
	}
}

// === REDIS OPERATIONS ===

export async function storeOrderInRedis(order: Order): Promise<string> {
	try {
		const key = uuidv4();
		const redisKey = `payment_order:${key}`;

		const orderData = {
			...order,
			storedAt: new Date().toISOString(),
		};

		// Debug: Log what we're trying to store
		console.log(`[ORDER] Attempting to store order data:`, {
			orderKeys: Object.keys(order),
			orderDataKeys: Object.keys(orderData),
			orderType: typeof order,
			orderDataType: typeof orderData,
		});

		// Test JSON serialization before storing
		try {
			const testJson = JSON.stringify(orderData);
			console.log(
				`[ORDER] JSON serialization test successful, length: ${testJson.length}`,
			);
		} catch (jsonError) {
			console.error(`[ORDER] JSON serialization failed:`, jsonError);
			throw new Error(`Order cannot be serialized to JSON: ${jsonError}`);
		}

		// Store with 24 hour expiry (86400 seconds)
		// Upstash Redis handles serialization automatically, so don't JSON.stringify
		await redis.setex(redisKey, 86400, orderData);

		console.log(`[ORDER] Stored order in Redis with key: ${redisKey}`);
		return key;
	} catch (error) {
		console.error("[ORDER] Failed to store order in Redis:", error);
		throw new Error(`Redis storage failed: ${error}`);
	}
}

export async function getOrderFromRedis(key: string): Promise<Order | null> {
	try {
		const redisKey = `payment_order:${key}`;
		const orderData = await redis.get(redisKey);

		if (!orderData) {
			console.log(`[ORDER] No order found for key: ${redisKey}`);
			return null;
		}

		// Debug: Log what we retrieved
		console.log(`[ORDER] Retrieved raw data from Redis:`, {
			key: redisKey,
			dataType: typeof orderData,
			dataLength: orderData ? String(orderData).length : 0,
			dataPreview: orderData ? String(orderData).substring(0, 100) : "null",
		});

		// Upstash Redis returns the object directly, no need to JSON.parse
		console.log(`[ORDER] Retrieved order from Redis with key: ${redisKey}`);
		return orderData as Order;
	} catch (error) {
		console.error("[ORDER] Failed to retrieve order from Redis:", error);
		return null;
	}
}

// === DATABASE PROCESSING ===

export const createCustomer = async (
	customer: Customer,
	franchiseId?: number,
): Promise<number> => {
	// Explicitly specify only the columns we want to insert
	const customerData = {
		first_name: customer.first_name,
		last_name: customer.last_name,
		email: customer.email,
		phone_number: parseInt(customer.phone, 10),
	};

	const { data: customerResult, error: customerError } = await supabase
		.from("customers")
		.insert([customerData])
		.select("customer_id")
		.single();

	if (customerError) throw customerError;

	if (customer.allow_marketing === true && franchiseId) {
		await upsertMarketingConsent({
			franchiseId,
			customerId: customerResult.customer_id,
			channels: CHECKOUT_MARKETING_CHANNELS,
			status: "subscribed",
			consentSource: "checkout_checkbox",
			supabaseClient: supabase,
		});
	}

	return customerResult.customer_id;
};

/**
 * Cart/website send prep lead time in minutes (e.g. 20, 30, 45). A true scheduled
 * pickup time is sent as Unix epoch seconds (values well above any minute count).
 */
const TIME_REQUESTED_AS_UNIX_SECONDS_MIN = 1_000_000_000;
const RESERVED_GUEST_PHONE_NUMBER = 0;

function parsePhoneNumber(
	phone: string | number | null | undefined,
): number | null {
	if (phone == null) return null;
	const digits = String(phone).replace(/\D/g, "");
	if (!digits) return null;
	const parsed = Number.parseInt(digits, 10);
	return Number.isFinite(parsed) ? parsed : null;
}

export function isGuestCustomer(
	customer: Partial<Customer> | null | undefined,
): boolean {
	if (!customer) return false;

	const firstName = String(customer.first_name ?? "")
		.trim()
		.toLowerCase();
	const lastName = String(customer.last_name ?? "")
		.trim()
		.toLowerCase();
	const phoneNumber = parsePhoneNumber(customer.phone);

	return (
		customer.customer_id === 0 ||
		phoneNumber === RESERVED_GUEST_PHONE_NUMBER ||
		(firstName === "guest" && lastName === "customer") ||
		(firstName === "customer" && lastName === "customer")
	);
}

export async function getGuestCustomerId(
	supabaseClient: SupabaseClient | any = supabase,
): Promise<number> {
	const { data, error } = await supabaseClient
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

// this is a temporary slop function
// to get rid of the 7 pm error on all
// new orders. i know its bad but its just
// so they stop shitting their pants complaining
export function orderTimeRequestedToDbTimestamptz(
	timeRequested: number | string | Date | undefined | null,
	placedAt: Date,
): string | null {
	if (timeRequested == null || timeRequested === 0) {
		return null;
	}

	if (timeRequested instanceof Date) {
		return Number.isNaN(timeRequested.getTime())
			? null
			: timeRequested.toISOString();
	}

	if (typeof timeRequested === "string") {
		const trimmed = timeRequested.trim();
		if (!trimmed || trimmed === "0") return null;

		const numericValue = Number(trimmed);
		if (Number.isFinite(numericValue)) {
			timeRequested = numericValue;
		} else {
			const parsedDate = new Date(trimmed);
			return Number.isNaN(parsedDate.getTime())
				? null
				: parsedDate.toISOString();
		}
	}

	if (!Number.isFinite(timeRequested)) {
		return null;
	}

	if (timeRequested >= TIME_REQUESTED_AS_UNIX_SECONDS_MIN) {
		const requestedDate = new Date(timeRequested * 1000);
		return Number.isNaN(requestedDate.getTime())
			? null
			: requestedDate.toISOString();
	}

	if (timeRequested <= 0) {
		return null;
	}

	const requestedDate = addMinutes(placedAt, timeRequested);
	return Number.isNaN(requestedDate.getTime())
		? null
		: requestedDate.toISOString();
}

export async function processOrderToDatabase(
	order: Order,
	supabase: any,
): Promise<Order> {
	try {
		const { total, subtotal, discount, discountedSubtotal, serviceFee, tax } =
			await calculateOrderTotal(order, 0.06, supabase);

		console.log(
			"deconstructed params from calculateOrderTotal",
			JSON.stringify({
				total,
				subtotal,
				discount,
				discountedSubtotal,
				serviceFee,
				tax,
			}),
		);

		// 1. Create or find customer
		let customerId = order.customer.customer_id;
		const shouldOptInMarketing = order.customer.allow_marketing === true;
		const phoneNumber = parsePhoneNumber(order.customer.phone);

		if (isGuestCustomer(order.customer)) {
			customerId = await getGuestCustomerId(supabase);
		}

		if (!customerId) {
			// if they didn't provide an id
			// see if there is one associated with the phone number
			const { data: existingCustomer } =
				phoneNumber == null
					? { data: null }
					: await supabase
						.from("customers")
						.select("customer_id")
						.eq("phone_number", phoneNumber)
						.single();

			if (existingCustomer) {
				customerId = existingCustomer.customer_id;
			} else {
				// Create new customer
				const newCustomerData: Record<string, any> = {
					first_name: order.customer.first_name,
					last_name: order.customer.last_name,
					phone_number: phoneNumber,
					email: order.customer.email,
				};
				const { data: newCustomer, error: customerError } = await supabase
					.from("customers")
					.insert([newCustomerData])
					.select("customer_id")
					.single();

				if (customerError) throw customerError;
				customerId = newCustomer.customer_id;
			}
		}

		if (shouldOptInMarketing && customerId) {
			const franchiseId = await getFranchiseIdForLocation({
				locationId: order.location_id,
				supabaseClient: supabase,
			});

			if (!franchiseId) {
				throw new Error("Failed to get franchise ID for location");
			}

			await upsertMarketingConsent({
				franchiseId,
				customerId,
				channels: CHECKOUT_MARKETING_CHANNELS,
				status: "subscribed",
				consentSource: "checkout_checkbox",
				supabaseClient: supabase,
			});
		}

		// 2. Create main order
		const timePlaced = new Date();
		const { data: orderData, error: orderError } = await supabase
			.from("orders")
			.insert([
				{
					customer_id: customerId,
					location_id: order.location_id,
					order_type_id: order.type_id,
					order_method: order.method_id,
					time_placed: timePlaced.toISOString(),
					subtotal,
					promo_code: order.promo_code || null,
					time_requested: orderTimeRequestedToDbTimestamptz(
						order.time_requested,
						timePlaced,
					),
					order_status: 1, // preparing
					total,
					tax,
					service_fee: serviceFee,
					discount,
				},
			])
			.select("*")
			.single();

		if (orderError) throw orderError;
		const orderId = orderData.order_id;

		// 3. Process each order item
		for (const orderItem of order.items) {
			await processOrderItem(supabase, orderId, orderItem);
		}
		console.log(`[ORDER] Successfully processed order ${orderId} to database`);
		return {
			...order,
			order_id: orderId,
			time_placed: new Date(orderData.time_placed),
			customer: {
				...order.customer,
				customer_id: customerId,
			},
			subtotal,
			total,
			tax,
			service_fee: serviceFee,
			discount,
		};
	} catch (error) {
		console.error("[ORDER] Failed to process order to database:", error);
		throw new Error(`Database processing failed: ${error}`);
	}
}

/**
 * Used to create a charge record in the database. This charge is marked as pending until the webhook confirms it.
 * @param orderId - The order ID to create the charge for
 * @param charge - The charge object to insert
 * @returns The ID of the created charge
 */
export async function createCharge(
	orderId: number,
	charge: Charge,
): Promise<number> {
	try {
		const { data, error } = await supabase
			.from("charges")
			.insert([
				{
					order_id: orderId,
					subtotal: charge.subtotal,
					tax: charge.tax,
					tip: charge.tip,
					discount: charge.discount || 0,
					service_fee: charge.service_fee,
					total: charge.total,
					charge_id: null, // Pending until webhook confirms payment
					charge_status: 2, // 2 = pending
				},
			])
			.select("id")
			.single();

		if (error) {
			console.error("[PAYMENT] Failed to insert pending charge:", error);
			throw new Error("Failed to create pending charge record");
		}

		console.log(
			`[PAYMENT] Created pending charge ${data.id} for order ${orderId}`,
		);
		return data.id;
	} catch (error) {
		console.error("[ORDER] Failed to create charge:", error);
		throw new Error(`Database processing failed: ${error}`);
	}
}

/**
 * Used to mark a charge as complete in the database.
 * @param chargeId - The Zorgo database charge ID to mark as complete
 * @param stripeCharge - The Stripe charge object
 * @param status - The status to update the charge to (1 = complete, 2 = pending)
 */
export async function updateChargeStatus(
	chargeId: number,
	stripeCharge?: Stripe.Charge,
	status?: number,
): Promise<void> {
	const { error: updateError } = await supabase
		.from("charges")
		.update({
			charge_id: stripeCharge?.id,
			charge_status: status,
		})
		.eq("id", Number(chargeId));

	if (updateError) {
		console.error("[WEBHOOK] Failed to update pending charge:", updateError);
		throw new Error(`Failed to update charge record: ${updateError.message}`);
	}

	console.log(
		`[WEBHOOK] Updated charge ${chargeId} with Stripe charge_id: ${stripeCharge?.id} to status complete ${status}`,
	);
}

/**
 * Automatically checks if an order is fully paid based on the charges associated with the order then updated the order status.
 * @param orderId - The order ID to update the payment status for
 * @param isFullyPaid - An override confirming the order is fully paid
 * @returns The order status (6 = paid, 7 = partially_paid)
 */
export async function updateOrderPaymentStatus(
	orderId: number,
	isFullyPaid?: boolean,
): Promise<number> {
	if (isFullyPaid) {
		const { error } = await supabase
			.from("orders")
			.update({
				order_status: 6, // 6 = paid
			})
			.eq("order_id", orderId);

		if (error) {
			console.error(`[WEBHOOK] Failed to update order status:`, error);
			throw error;
		}

		console.log(`[WEBHOOK] Order ${orderId} status updated to paid`);

		return 6;
	}

	// check payment status
	try {
		const [charges, orderRow] = await Promise.all([
			getOrderCharges(orderId, supabase),
			getOrderRow(orderId, supabase),
		]);

		// Coerce DB/JSON types: PostgREST may return bigint/numeric as strings; strict
		// `=== 1` would drop every charge and leave amountPaid=0 → false "partially paid".
		const amountPaid = charges
			.filter((charge) => Number(charge.charge_status) === 1)
			.reduce((sum, charge) => sum + Number(charge.total ?? 0), 0);
		const orderTotal = Number(orderRow.total ?? 0);
		const isFullyPaid = amountPaid >= orderTotal;

		const orderStatus = isFullyPaid ? 6 : 7;

		const { error } = await supabase
			.from("orders")
			.update({
				order_status: orderStatus,
			})
			.eq("order_id", orderId);
		if (error) {
			console.error(`[WEBHOOK] Failed to update order status:`, error);
			throw error;
		}

		console.log(
			`[WEBHOOK] Order ${orderId} status updated to ${isFullyPaid ? "paid" : "partially_paid"} (paid ${amountPaid} of ${orderTotal} cents)`,
		);

		return orderStatus;
	} catch (error: any) {
		console.error(`[WEBHOOK] Error updating payment status:`, error.message);
		throw error;
	}
}

/**
 * Handles the refund cases
 * @param orderId - The order ID to update the payment status for
 * @param chargeId - An optional parameter in the case that a specific charge is being refunded
 * @returns The order status
 */
export async function updateOrderStatusRefund(
	orderId: number,
	chargeId?: number,
): Promise<void> {
	if (orderId && !chargeId) {
		// full order refund
		// set the order status to refunded and all charges associated with it
		const { error } = await supabase
			.from("orders")
			.update({
				order_status: 5, // 5 = refunded for order
			})
			.eq("order_id", orderId);

		if (error) {
			console.error(`[WEBHOOK] Failed to update order status:`, error);
			throw error;
		}

		const { error: chargesError } = await supabase
			.from("charges")
			.update({
				charge_status: 3, // 3 = refunded for charge
			})
			.eq("order_id", orderId);
		if (chargesError) {
			console.error(`[WEBHOOK] Failed to update charges:`, chargesError);
			throw chargesError;
		}
	} else if (orderId && chargeId) {
		// partial charge refund
		// set the charge status to refunded and the order status to partially_refunded
		const { error: orderError } = await supabase
			.from("orders")
			.update({
				order_status: 8, // 8 = partially_refunded for order
			})
			.eq("order_id", orderId);
		if (orderError) {
			console.error(`[WEBHOOK] Failed to update order status:`, orderError);
			throw orderError;
		}

		const { error: chargeError } = await supabase
			.from("charges")
			.update({
				charge_status: 3, // 3 = refunded for charge
			})
			.eq("id", chargeId);

		if (chargeError) {
			console.error(`[WEBHOOK] Failed to update charge status:`, chargeError);
			throw chargeError;
		}
	} else {
		throw new Error("Invalid request");
	}
}

async function _processOrderItem(
	supabase: any,
	orderId: number,
	orderItem: OrderItem,
): Promise<number> {
	const { data: orderItemData, error: orderItemError } = await supabase
		.from("order_items")
		.insert([
			{
				order_id: orderId,
				item_id: orderItem.item_id,
				quantity: orderItem.quantity,
				price_at_order: orderItem.price,
				comments: orderItem.comments || null,
			},
		])
		.select("order_item_id")
		.single();

	if (orderItemError) throw orderItemError;
	const orderItemId = orderItemData.order_item_id;

	// default components for said item
	const { data: defaultComponents, error: defaultError } = await supabase
		.from("item_components")
		.select("component_id")
		.eq("item_id", orderItem.item_id);

	if (defaultError) {
		console.error("[ORDER] Failed to fetch default components:", defaultError);
		throw defaultError;
	}

	// default ids
	const defaultComponentIds = (defaultComponents || []).map(
		(c: any) => c.component_id,
	);

	// extract ids from rules if for all rule selections that are components
	// TODO: add item functionality later in case users wanna choose items for bundles idk
	const ruleSelectionComponentIds: number[] = [];
	if (orderItem.selections && orderItem.selections.length > 0) {
		orderItem.selections.forEach((ruleSelection) => {
			ruleSelection.selections.forEach((selection) => {
				if (selection.type === "component") {
					ruleSelectionComponentIds.push(selection.id);
				}
			});
		});
	}

	// Combine all component IDs
	const allComponentIds = [
		...new Set([...defaultComponentIds, ...ruleSelectionComponentIds]),
	];

	// Find removed components: in default but NOT in attached (with quantity 0)
	const removedComponents = orderItem.components?.filter(
		(c) => defaultComponentIds.includes(c.id) && c.quantity_servings === 0,
	);

	// Find added components: in allComponentIds but NOT in default
	const addedComponentIds = allComponentIds.filter(
		(id) => !defaultComponentIds.includes(id),
	);

	// Find unchanged components: in both default and attached with quantity > 0
	const unchangedComponents = orderItem.components?.filter(
		(c) => defaultComponentIds.includes(c.id) && c.quantity_servings > 0,
	);

	console.log("[ORDER] Component analysis:", {
		default: defaultComponentIds,
		ruleSelections: ruleSelectionComponentIds,
		removed: removedComponents?.map((c) => c.id),
		added: addedComponentIds,
		unchanged: unchangedComponents?.map((c) => c.id),
	});

	const componentsToInsert: Array<{
		order_item_id: number;
		component_id: number;
		quantity_servings: number;
		is_base: boolean;
	}> = [];

	// Insert removed components (quantity_servings = 0)
	if (removedComponents && removedComponents.length > 0) {
		removedComponents.forEach((component) => {
			componentsToInsert.push({
				order_item_id: orderItemId,
				component_id: component.id,
				quantity_servings: 0,
				is_base: true,
			});
		});
		console.log(
			`[ORDER] Prepared ${removedComponents?.length} removed components`,
		);
	}

	// Insert added components (from rules or customizations, not in defaults)
	if (addedComponentIds.length > 0) {
		addedComponentIds.forEach((componentId: number) => {
			// Get the actual quantity_servings from attachedComponents if it exists
			const attachedComp = orderItem.components?.find(
				(c) => c.id === componentId,
			);
			const quantity = attachedComp?.quantity_servings || 1;

			componentsToInsert.push({
				order_item_id: orderItemId,
				component_id: componentId,
				quantity_servings: quantity,
				is_base: false,
			});
		});
		console.log(
			`[ORDER] Prepared ${addedComponentIds.length} added components`,
		);
	}

	// Insert unchanged components (using actual quantity_servings values)
	if (unchangedComponents && unchangedComponents.length > 0) {
		unchangedComponents.forEach((component) => {
			componentsToInsert.push({
				order_item_id: orderItemId,
				component_id: component.id,
				quantity_servings: component.quantity_servings,
				is_base: true,
			});
		});
		console.log(
			`[ORDER] Prepared ${unchangedComponents.length} unchanged default components`,
		);
	}

	if (componentsToInsert.length > 0) {
		const { error: insertError } = await supabase
			.from("order_item_components")
			.insert(componentsToInsert);

		if (insertError) {
			console.error("[ORDER] Failed to insert components:", insertError);
			throw insertError;
		}
		console.log(
			`[ORDER] Successfully inserted ${componentsToInsert.length} total components`,
		);
	}
	return orderItemId as number;
}

export async function processOrderItem(
	supabase: any,
	orderId: number,
	orderItem: OrderItem,
): Promise<void> {
	// insert order item
	const { data: orderItemData, error: orderItemError } = await supabase
		.from("order_items")
		.insert([
			{
				order_id: orderId,
				item_id: orderItem.item_id,
				quantity: orderItem.quantity,
				price_at_order: orderItem.price,
				comments: orderItem.comments || null,
			},
		])
		.select("order_item_id")
		.single();

	if (orderItemError) throw orderItemError;
	const orderItemId = orderItemData.order_item_id;

	// insert order item components
	const components = orderItem.components
		? orderItem.components.map((component) => ({
			order_item_id: orderItemId,
			component_id: component.id,
			quantity_servings: component.quantity_servings,
			is_base: component.is_base,
		}))
		: [];

	const { data: orderItemComponentsData, error: orderItemComponentsError } =
		await supabase
			.from("order_item_components")
			.insert(components)
			.select("order_item_id");

	if (orderItemComponentsError) throw orderItemComponentsError;

	// insert selected components
	const selectedItems: Array<SelectedItem> = [];
	const selectedComponents: Array<SelectedComponent> = [];

	orderItem.selections
		? orderItem.selections.map((rule) =>
			rule.selections.map((selection) => {
				if (selection.type === "item") {
					selectedItems.push({
						order_item_id: orderItemId,
						rule_id: rule.rule_id || 0,
						quantity: selection.quantity,
						upcharge: selection.upcharge,
						item: {
							item_id: selection.id,
							name: selection.name,
							price: selection.upcharge,
						},
					});
				} else if (selection.type === "component") {
					selectedComponents.push({
						order_item_id: orderItemId,
						rule_id: rule.rule_id || 0,
						quantity: selection.quantity,
						upcharge: selection.upcharge,
						component: {
							//maybe get rid of entire component object here
							component_id: selection.id,
							name: selection.name,
						},
					});
				}
			}),
		)
		: [];

	// push selected items and components to the database
	const { error: selectedItemsError } = await supabase
		.from("order_item_selected_items")
		.insert(
			selectedItems.map((item) => {
				return {
					order_item_id: item.order_item_id,
					rule_id: item.rule_id,
					item_id: item.item?.item_id,
					quantity: item.quantity,
					upcharge_price: item.upcharge,
				};
			}),
		);
	const { error: selectedComponentsError } = await supabase
		.from("order_item_selected_components")
		.insert(
			selectedComponents.map((component) => {
				return {
					order_item_id: component.order_item_id,
					rule_id: component.rule_id,
					component_id: component.component?.component_id,
					quantity: component.quantity,
					upcharge_price: component.upcharge,
				};
			}),
		);

	if (selectedItemsError) {
		console.error(
			"[ORDER] Failed to insert selected items:",
			selectedItemsError,
		);
		throw selectedItemsError;
	}
	if (selectedComponentsError) {
		console.error(
			"[ORDER] Failed to insert selected components:",
			selectedComponentsError,
		);
		throw selectedComponentsError;
	}

	// now we rejoice!
}

// === EMAIL OPERATIONS ===

export async function sendOrderConfirmation({
	order,
	charge,
	orderId,
}: {
	order: Order;
	charge: Charge;
	orderId: number;
}): Promise<void> {
	try {
		if (!charge) {
			console.error("[EMAIL] Cannot send order confirmation: charge is null");
			throw new Error("Email sending failed: charge record not found");
		}
		// 1. Get order details
		if (!order.customer || !order.customer.email) {
			console.log("[EMAIL] No customer or email provided, skipping email");
			return;
		}

		// Get location info (single DB query)
		const { data: locationData } = await supabase
			.from("locations")
			.select("name, address, franchises(name)")
			.eq("location_id", order.location_id)
			.single();

		const restaurant = {
			name: (locationData?.franchises as any)?.name || "Restaurant",
			locationName: locationData?.name || `Location ${order.location_id}`,
			address: locationData?.address,
		};

		// Calculate totals directly from order data

		// 2. Prepare data for React template
		const templateProps = {
			order,
			restaurant,
			subtotal: charge.subtotal,
			tax: charge.tax,
			tip: charge.tip,
			total: charge.total,
			discount: charge.discount,
			orderNumber: orderId.toString(),
		};

		// Fetch item display names using base item context (single round trip group)
		const uniqueItemIds = Array.from(
			new Set(order.items.map((it) => it.item_id)),
		);
		let itemNamesObj: Record<number, string> = {};
		try {
			itemNamesObj = await getItemDisplayNames(uniqueItemIds);
		} catch (e) {
			console.warn(
				"[EMAIL] Failed to compute item display names, falling back to IDs",
				e,
			);
		}

		// 3. Send email content
		const emailHtml = await render(
			OrderConfirmationEmail({
				...templateProps,
				itemNames: itemNamesObj,
			}),
		);

		const { data, error } = await resend.emails.send({
			from: "confirmation@zorgotech.com",
			to: order.customer.email,
			subject: `Order Confirmation - ${restaurant.name}`,
			html: emailHtml,
		});

		if (error) {
			console.error("[EMAIL] Failed to send confirmation:", error);
			throw error;
		}

		console.log(
			`[EMAIL] Order confirmation sent to ${order.customer.email}:`,
			data?.id,
		);
	} catch (error) {
		console.error("[EMAIL] Error sending order confirmation:", error);
		throw new Error(`Email sending failed: ${error}`);
	}
}

export async function getItemPrices(
	itemIds: number[],
): Promise<Map<number, number>> {
	const { data, error } = await supabase
		.from("items")
		.select("item_id, price")
		.in("item_id", itemIds);

	if (error) throw error;

	const itemPriceMap = new Map<number, number>();
	data.forEach((item: any) => {
		itemPriceMap.set(item.item_id, item.price);
	});
	return itemPriceMap;
}

export async function getItemNames(
	itemIds: number[],
): Promise<Map<number, string>> {
	const { data, error } = await supabase
		.from("items")
		.select("item_id, name")
		.in("item_id", itemIds);

	if (error) throw error;

	const itemNameMap = new Map<number, string>();
	data.forEach((item: any) => {
		itemNameMap.set(item.item_id, item.name);
	});
	return itemNameMap;
}

/**
 * Build display names for items with base item context.
 * If a base item has multiple items, display as "<item.name> <base_items.name>".
 * If a base item has a single item, display just base_items.name.
 */
export async function getItemDisplayNames(
	itemIds: number[],
): Promise<Record<number, string>> {
	if (itemIds.length === 0) return {};

	// 1) Fetch items with their base_item_id and item name
	const { data: itemsData, error: itemsError } = await supabase
		.from("items")
		.select("item_id, base_item_id, name")
		.in("item_id", itemIds);

	if (itemsError) throw itemsError;

	// 2) Collect all referenced base_item_id's
	const baseIds = Array.from(
		new Set((itemsData || []).map((row: any) => row.base_item_id)),
	);

	// 3) Fetch counts per base_item_id to know if there are multiple items per base
	const { data: baseItemsCounts, error: baseItemsError } = await supabase
		.from("items")
		.select("base_item_id, item_id")
		.in("base_item_id", baseIds);

	if (baseItemsError) throw baseItemsError;

	const baseIdToCount = new Map<number, number>();
	for (const row of baseItemsCounts || []) {
		const baseId = row.base_item_id as number;
		baseIdToCount.set(baseId, (baseIdToCount.get(baseId) || 0) + 1);
	}

	// 4) Fetch base item names
	const { data: baseData, error: baseError } = await supabase
		.from("base_items")
		.select("base_item_id, name")
		.in("base_item_id", baseIds);

	if (baseError) throw baseError;

	const baseIdToName = new Map<number, string>();
	for (const row of baseData || []) {
		baseIdToName.set(row.base_item_id as number, row.name as string);
	}

	// 5) Build display name per item
	const result: Record<number, string> = {};
	for (const row of itemsData || []) {
		const itemId = row.item_id as number;
		const baseId = row.base_item_id as number;
		const itemName = row.name as string;
		const baseName = baseIdToName.get(baseId) || "";
		const countForBase = baseIdToCount.get(baseId) || 0;

		// If more than one item under the same base, show "itemName baseName"
		// Else show just baseName
		const displayName =
			countForBase > 1 ? `${itemName} ${baseName}` : baseName || itemName;

		result[itemId] = displayName.trim();
	}

	return result;
}

// === STRIPE/PAYMENT OPERATIONS ===
async function getPromotionsFromOrder(
	order: Order,
	supabaseClient: SupabaseClient,
) {
	const promoCode = order.promo_code?.trim() || null;
	const promotionIds = Array.from(
		new Set([
			...order.items.flatMap((item) =>
				item.applied_promo_id ? [item.applied_promo_id] : [],
			),
			...(promoCode && Number.isFinite(Number(promoCode))
				? [Number(promoCode)]
				: []),
		]),
	).filter(Number.isFinite);

	// no promos to return
	if (promotionIds.length === 0 && !promoCode) return [];

	const [promosByIdResult, promosByCodeResult] = await Promise.all([
		promotionIds.length > 0
			? supabaseClient
				.from("promotions")
				.select("*")
				.in("id", promotionIds)
				.eq("is_active", true)
			: Promise.resolve({ data: [], error: null }),
		promoCode
			? supabaseClient
				.from("promotions")
				.select("*")
				.eq("promo_code", promoCode)
				.eq("is_active", true)
			: Promise.resolve({ data: [], error: null }),
	]);

	if (promosByIdResult.error) throw promosByIdResult.error;
	if (promosByCodeResult.error) throw promosByCodeResult.error;

	const promosFromDb = [
		...(promosByIdResult.data ?? []),
		...(promosByCodeResult.data ?? []),
	].reduce<Promotion[]>((acc, promo) => {
		if (!acc.some((p) => p.id === promo.id)) acc.push(promo as Promotion);
		return acc;
	}, []);

	if (!promosFromDb || promosFromDb.length === 0) {
		console.error("Attached promotions not found in database", {
			promotionIds,
			promoCode,
		});
		return [];
	}

	return promosFromDb;
}

/**
 * Calculate the total price which needs to be paid for an order.
 * @param order the order whose total is being calculated
 * @param taxRate a rate greater than 1; 1.06 for a 6% tax rate
 * @returns the total price which needs to be paid
 */
export async function calculateOrderTotal(
	order: Order,
	taxRate: number,
	supabaseClient?: SupabaseClient,
): Promise<{
	total: number;
	subtotal: number;
	discount: number;
	discountedSubtotal: number;
	serviceFee: number;
	tax: number;
}> {
	const db = supabaseClient ?? supabase;
	const subtotal = await calculateOrderSubtotal(order);

	const currentDate = new Date();
	let discount = 0;

	// if they have attached promos, resolve them
	if (order.promo_code || order.items.some((item) => item.applied_promo_id)) {
		const promotions = await getPromotionsFromOrder(order, db);

		if (order.promo_code) {
			const orderPromo = promotions.find(
				(p) => p.promo_code === order.promo_code || String(p.id) === order.promo_code,
			);
			if (orderPromo) discount = calculatePromoDiscount(orderPromo, order, currentDate);
		} else {
			// For item promos, call calculatePromoDiscount once per unique promo against the
			// full order so order-level conditions (min_purchase_amount) are evaluated correctly.
			const uniquePromoIds = [
				...new Set(order.items.map((i) => i.applied_promo_id).filter(Boolean)),
			];
			for (const promoId of uniquePromoIds) {
				const promo = promotions.find((p) => p.id === promoId);
				if (promo) discount += calculatePromoDiscount(promo, order, currentDate);
			}
		}
	}

	const discountedSubtotal = subtotal - discount;
	const tax = Math.round(discountedSubtotal * taxRate);

	const serviceFee =
		order.method_id === 2
			? Math.floor(discountedSubtotal * 0.02)
			: calculateApplicationFee(discountedSubtotal, order.method_id);

	const total = discountedSubtotal + tax + serviceFee;

	return {
		total,
		subtotal,
		discount: discount,
		discountedSubtotal,
		serviceFee,
		tax,
	};
}

export async function calculateOrderSubtotal(order: Order): Promise<number> {
	const subtotal = order.items.reduce((total, item) => {
		// Calculate base item price
		const basePrice = item.price;

		// Add selection upcharges
		const selectionsTotal =
			item.selections?.reduce((ruleSum, ruleSelection) => {
				return (
					ruleSum +
					ruleSelection.selections.reduce((selSum, selection) => {
						return selSum + selection.upcharge;
					}, 0)
				);
			}, 0) || 0;

		const itemTotal = (basePrice + selectionsTotal) * item.quantity;

		console.log(
			`Item ${item.item_id}: base=${basePrice}, selections=${selectionsTotal}, total=${itemTotal}`,
		);

		return total + itemTotal;
	}, 0);

	return Math.floor(subtotal);
}

export function calculateApplicationFee(
	amount: number,
	methodId: number,
): number {
	// Method IDs: 1=kiosk, 2=website, 3=pos, etc.
	switch (methodId) {
		case 1:
			return 25;
		default:
			return Math.floor(0.04 * amount);
	}
}

/**
 * Allocate a charge amount to the subtotal, tax, and service fee columns.
 * @param chargeAmount the amount to allocate
 * @param order the order to allocate the charge to
 * @param settledCharges the charges that have already been settled for this order
 * @returns the allocated charge amounts
 */
export function allocateChargeLegs(
	chargeAmount: number,
	order: Order,
	settledCharges: Charge[],
): { chargeSubtotal: number; chargeTax: number; chargeFee: number } {
	const subtotalAlreadyCharged = settledCharges.reduce(
		(sum, c) => sum + (c.subtotal ?? 0),
		0,
	);
	const taxAlreadyCharged = settledCharges.reduce(
		(sum, c) => sum + (c.tax ?? 0),
		0,
	);
	const feeAlreadyCharged = settledCharges.reduce(
		(sum, c) => sum + (c.service_fee ?? 0),
		0,
	);

	const effectiveSubtotal = (order.subtotal ?? 0) - (order.discount ?? 0);

	let remaining = chargeAmount;

	const chargeSubtotal = Math.min(
		remaining,
		effectiveSubtotal - subtotalAlreadyCharged,
	);
	remaining -= chargeSubtotal;

	const chargeTax = Math.min(remaining, (order.tax ?? 0) - taxAlreadyCharged);
	remaining -= chargeTax;

	const chargeFee = Math.min(
		remaining,
		(order.service_fee ?? 0) - feeAlreadyCharged,
	);

	return { chargeSubtotal, chargeTax, chargeFee };
}

/**
 * Calculate charges for an order or partial payment.
 *
 * @param order - The order to calculate charges for (includes promo_code for discounts)
 * @param tipAmount - Tip amount in cents (default 0)
 * @param paymentAmount - Optional partial payment amount in cents (for split payments).
 *                        If not provided, calculates for the full order subtotal.
 * @returns A single Charge object with all financial breakdown
 */
export async function calculateCharges(
	order: Order,
	tip: number = 0,
	paymentAmount?: number,
	supabaseClient?: SupabaseClient,
): Promise<Charge> {
	// get the order's subtotal
	const orderSubtotal = order.subtotal || (await calculateOrderSubtotal(order));

	let subtotal = paymentAmount || orderSubtotal;

	// calculate any discounts
	let discount = 0;
	if (order.method_id !== 3) {
		// only apply promotion for online orders
		const { discount: promoDiscount } = await calculateOrderTotal(
			order,
			0.06,
			supabaseClient,
		);
		discount = promoDiscount;
	}

	console.log(
		`[PAYMENT] Discount: $${discount / 100}, Subtotal: $${subtotal / 100}`,
	);

	if (subtotal <= 0) {
		throw new Error("Order total must be greater than zero");
	}

	// calculate aplication fee
	let serviceFee = calculateApplicationFee(subtotal, order.method_id);

	// account for website 2% markup in service fee
	if (order.method_id == 2) {
		// order is on website
		subtotal = Math.floor(subtotal * 1.02);
	}

	// calculate the tax on the order
	const tax = Math.round(subtotal * 0.06);

	const total = Math.round(subtotal + tax + tip - discount);

	console.log(
		`[PAYMENT] Final breakdown: subtotal=$${subtotal / 100}, tax=$${tax / 100}, tip=$${tip / 100}, serviceFee=$${serviceFee / 100}, total=$${total / 100}`,
	);

	return {
		subtotal,
		tax,
		service_fee: serviceFee,
		total,
		discount: discount || undefined,
		tip,
	};
}

// lib/paymentUtils.ts

export function getSettledCharges(order: Order) {
	return order.charges.filter((c) => Number(c.charge_status) === 1);
}

export function getAmountAlreadyPaid(settledCharges: Charge[]) {
	return settledCharges.reduce(
		(sum, c) => sum + (Number(c.total ?? 0) - Number(c.tip ?? 0)),
		0,
	);
}

export function getRemainingBalance(order: Order, amountAlreadyPaid: number) {
	return order.total! - amountAlreadyPaid;
}

export function getChargeAmount(
	amount: number | undefined,
	remainingBalance: number,
) {
	return amount ? Math.min(amount, remainingBalance) : remainingBalance;
}

export async function trackOrderCompleted(
	supabase: any,
	orderId: number,
	paymentMethod: string,
) {
	const { data: orderPlacedInteraction } = await supabase
		.from("interactions")
		.select("anonymous_id, customer_id, franchise_id, location_id")
		.eq("event_name", "order_placed")
		.eq("properties->content->>order_id", String(orderId))
		.order("timestamp", { ascending: false })
		.limit(1)
		.single();

	trackServerInteraction(
		supabase,
		"order_completed",
		paymentMethod,
		{
			order_id: orderId,
			customer_id: orderPlacedInteraction?.customer_id || undefined,
			anonymous_id: orderPlacedInteraction?.anonymous_id || undefined,
			payment_method: paymentMethod,
		},
		{
			anonymous_id: orderPlacedInteraction?.anonymous_id || undefined,
			customer_id: orderPlacedInteraction?.customer_id || undefined,
			franchise_id: orderPlacedInteraction?.franchise_id || undefined,
			location_id: orderPlacedInteraction?.location_id || undefined,
		},
	);
}

export async function updateOrderStatus(
	supabase: any,
	orderId: number,
	isFullyPaid: boolean,
) {
	const { error } = await supabase
		.from("orders")
		.update({ order_status: isFullyPaid ? 6 : 7 })
		.eq("order_id", orderId);
	if (error) console.error("[PAYMENT] Failed to update order status:", error);
}

export async function createPaymentIntent(
	amount: number,
	locationId: number,
	methodId: number,
	stripeAccountId: string,
	orderId: number,
	chargeId: number,
): Promise<Stripe.PaymentIntent> {
	const applicationFeeAmount = calculateApplicationFee(amount, methodId);

	console.log("Creating PaymentIntent:");
	console.log(`  Amount: ${amount} cents`);
	console.log(`  Order ID: ${orderId}`);
	console.log(`  Charge ID: ${chargeId}`);
	console.log(`  Location ID: ${locationId}`);
	console.log(`  Method ID: ${methodId}`);
	console.log(`  Application Fee: ${applicationFeeAmount} cents`);

	try {
		// Determine payment method types based on method ID
		let paymentMethodTypes: string[];
		let captureMethod: "automatic" | "manual";

		switch (methodId) {
			case 1: // Kiosk
				paymentMethodTypes = ["card_present"];
				captureMethod = "automatic";
				break;
			case 2: // Website
				paymentMethodTypes = ["card"];
				captureMethod = "automatic";
				break;
			case 3: // Pos
				paymentMethodTypes = ["card_present"];
				captureMethod = "automatic";
				break;
			default:
				paymentMethodTypes = ["card_present"];
				captureMethod = "automatic";
		}

		const paymentIntentParams: Stripe.PaymentIntentCreateParams = {
			amount,
			currency: "usd",
			payment_method_types: paymentMethodTypes,
			capture_method: captureMethod,
			metadata: {
				order_id: orderId.toString(),
				charge_id: chargeId.toString(),
				location_id: locationId.toString(),
				method_id: methodId.toString(),
				created_at: new Date().toISOString(),
			},
		};

		if (applicationFeeAmount > 0) {
			paymentIntentParams.application_fee_amount = applicationFeeAmount;
		}

		const paymentIntent = await stripe.paymentIntents.create(
			paymentIntentParams,
			{ stripeAccount: stripeAccountId },
		);

		console.log("PaymentIntent created:", paymentIntent.id);
		return paymentIntent;
	} catch (err: any) {
		console.error("Stripe PaymentIntent error:", err.message);
		throw new Error(`Failed to create payment intent - ${err.message}`);
	}
}

// === MENU ITEM IMAGE INSERTION AND FETCHING ===
// We store processed image locations in Supabase Storage and hang the path off the
// "base_items" table so all apps can resolve URLs consistently.

/**
 * Build the canonical storage path for a base item's processed image.
 * Example: base_items/123/processed.png
 */
export function buildBaseItemImagePath(baseItemId: number): string {
	return `base_items/${baseItemId}/processed.png`;
}

/**
 * Insert the given storage path for a menu item image into the items table.
 *
 * This assumes the "items" table has a column, e.g. image_path (text), that
 * stores the relative path inside the product-images bucket.
 */
export async function setMenuItemImagePath(
	itemId: number,
	imagePath: string,
): Promise<void> {
	const { error } = await supabase
		.from("items")
		.update({ image_path: imagePath })
		.eq("item_id", itemId);

	if (error) {
		console.error("[ITEM_IMAGE] Failed to set image path", {
			itemId,
			imagePath,
			error,
		});
		throw error;
	}

	console.log("[ITEM_IMAGE] Stored image path for item", { itemId, imagePath });
}

export async function setBaseItemImagePath(
	baseItemId: number,
	imagePath: string,
): Promise<void> {
	const { error } = await supabase
		.from("base_items")
		.update({ image_path: imagePath })
		.eq("base_item_id", baseItemId);

	if (error) {
		console.error("[ITEM_IMAGE] Failed to set base item image path", {
			baseItemId,
			imagePath,
			error,
		});
		throw error;
	}

	console.log("[ITEM_IMAGE] Stored image path for base item", {
		baseItemId,
		imagePath,
	});
}

/**
 * Fetch the stored image path for a menu item from the items table.
 * Returns null if no image_path is set.
 */
export async function getMenuItemImagePath(
	itemId: number,
): Promise<string | null> {
	const { data, error } = await supabase
		.from("items")
		.select("image_path")
		.eq("item_id", itemId)
		.single();

	if (error) {
		console.error("[ITEM_IMAGE] Failed to fetch image path", {
			itemId,
			error,
		});
		throw error;
	}

	return (data as any)?.image_path ?? null;
}

/**
 * Given a Supabase client and item id, return a public URL
 * for the item's image if one is set.
 */
export function getMenuItemImagePublicUrl(
	client: SupabaseClient,
	bucket: string,
	imagePath: string | null,
): string | null {
	if (!imagePath) return null;
	const { data } = client.storage.from(bucket).getPublicUrl(imagePath);
	return data?.publicUrl ?? null;
}


export async function isDeviceActive(androidId: string): Promise<boolean> {
	const { data, error } = await supabase
		.from("devices")
		.select("*")
		.eq("android_id", androidId)
		.single()

	if (error) {
		console.error("Failed to get device record", error);
		throw error;
	}

	if (!data || data.active === false) {
		return false;
	} else {
		return true
	}

}


export async function getToken(androidId: string) {


	const deviceAuthSecret = process.env.POS_DEVICE_AUTH_SECRET;
	const supabaseJwtSecret = process.env.SUPABASE_JWT_SECRET;
	const supabaseUrl = process.env.SUPABASE_URL;

	if (!deviceAuthSecret) throw new Error("POS_DEVICE_AUTH_SECRET is not configured");
	if (!supabaseJwtSecret) throw new Error("SUPABASE_JWT_SECRET is not configured");
	if (!supabaseUrl) throw new Error("SUPABASE_URL is not configured");

	// structure we'll use for the fake email
	const deviceEmail = `device-${androidId}@zorgo.ai.internal`;

	// make a password only the server can derive
	const devicePassword = createHmac("sha256", deviceAuthSecret).update(androidId).digest("hex");


	// determine if the user is already in supabase
	const { data: listUserData, error: listUserError } = await supabase.auth.admin.listUsers({ perPage: 1000 });
	if (!listUserData || listUserError) {
		throw new Error("Failed to list users");
	}

	let deviceUserId: string;


	// does the user already exist?
	const existingUser = listUserData.users.find((user) => user.email === deviceEmail);


	// if not, make a new entry
	if (!existingUser) {
		const { data: createUserData, error: createUserError } = await supabase.auth.admin.createUser({
			email: deviceEmail,
			password: devicePassword,
			email_confirm: true,
			user_metadata: {
				android_id: androidId,
				role: "pos_terminal",
			},
		});

		if (createUserError || !createUserData.user.id) {
			throw new Error("Failed to create device user");
		}

		deviceUserId = createUserData.user.id;

	} else {
		// if so, use the existing one we found
		deviceUserId = existingUser.id;
	}


	// get device id, per devices table, and the location they can access
	// based off of the passed in android id
	const { data: deviceRecord, error: deviceError } = await supabase
		.from("devices")
		.select("device_id, location_id")
		.eq("android_id", androidId)
		.single();

	if (deviceError || !deviceRecord) throw new Error("Device record not found");


	// generate a non expiring token for the user
	// by the use of rls, this token can ONLY be used if
	// their device.is_active column is true
	const secret = new TextEncoder().encode(supabaseJwtSecret);
	const token = await new SignJWT({
		role: "authenticated",
		android_id: androidId,
		device_id: deviceRecord.device_id,
		location_id: deviceRecord.location_id,
	})
		.setProtectedHeader({ alg: "HS256" })
		.setSubject(deviceUserId)
		.setAudience("authenticated")
		.setIssuer(`${supabaseUrl}/auth/v1`)
		.setIssuedAt(new Date().toISOString())
		.setExpirationTime("10y")
		.sign(secret);


	return { token, user_id: deviceUserId }


}