/**
 * Zorgo utility functions organized by operation type
 * Consolidates all business logic and utility functions in one place
 */

import { randomBytes } from "node:crypto";
import Stripe from "stripe";
import { v4 as uuidv4 } from "uuid";
import { addMinutes } from "date-fns";
import type { SupabaseClient } from "@supabase/supabase-js";
import { redis, supabase } from "./clients";
import { fetchLocation } from "./locations";
import {
	ChargeSchema,
	Customer,
	ORDER_STORE_CONSTANTS,
	Order,
	OrderItem,
	Promotion,
	calculateOrderSubtotal,
	calculateApplicationFee,
	calculateCustomerServiceFee,
	getCateringBaseItemIds,
	isCateringOrder,
} from "@zorgo/universal";
import {
	calculateCharges,
	calculateDeliveryFee,
	resolveCartDiscount,
} from "@zorgo/universal/utils/priceUtils";
import {
	getFranchiseFeatureConfig,
	type FranchiseFeatureConfig,
} from "@zorgo/universal/franchiseFeatureConfigs";
import { Charge } from "@zorgo/universal/interfaces";
import {
	distanceInMiles,
	getOrCreateCustomerID,
	insertOrderItems,
	isGuestCustomer,
	isWithinDeliveryRadius,
	processOrderComponents,
} from "@zorgo/universal/utils/orderUtils";
import { fetchOrder, repriceOrder } from "@zorgo/backend/orders/fetch";
import { getComponents } from "@zorgo/universal/utils/menuUtils";
import { createBackendLog, order as orderEvents } from "@zorgo/backend/log";
import {
	CHECKOUT_MARKETING_CHANNELS,
	getFranchiseIdForLocation,
	upsertMarketingConsent,
} from "@zorgo/backend/messaging";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

// === DATABASE OPERATIONS ===

export async function getStripeAccountIdForLocation(locationId: number): Promise<string> {
	// TEMPORARY, dev only: locations.stripe_account_id holds live-mode accounts, and a live
	// account has no test-mode connection — so a test-key charge never produces the
	// charge.succeeded the local webhook listens for. Pinned here rather than at a call site
	// so checkout and confirm can never resolve to different accounts. Remove when done.
	if (process.env.NODE_ENV === "development") return "acct_1QsWjfFNnWO2txyN";

	const location = await fetchLocation(locationId);
	if (!location?.stripe_account_id) {
		throw new Error(`Location ${locationId} has no Stripe account configured.`);
	}
	return location.stripe_account_id;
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


export function orderTimeRequestedToDbTimestamptz(
	timeRequested: string | Date | undefined | null,
	placedAt: Date,
): string {
	if (timeRequested instanceof Date) {
		return Number.isNaN(timeRequested.getTime())
			? addMinutes(placedAt, 20).toISOString()
			: timeRequested.toISOString();
	}

	if (timeRequested) {
		const parsed = new Date(timeRequested);
		if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
	}

	return addMinutes(placedAt, 20).toISOString();
}

const ORDER_CODE_CHARSET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

function generateOrderCode(): string {
	const bytes = randomBytes(3);
	return Array.from(
		bytes,
		(b) => ORDER_CODE_CHARSET[b % ORDER_CODE_CHARSET.length],
	).join("");
}

/**
 * Rejects delivery orders outside the franchise's configured radius. Runs at order
 * creation because a client-side check is advisory — a crafted payload would
 * otherwise bypass it.
 */
// ponytail: only enforced when the order carries coordinates. Addresses typed
// freehand (Places had no match, or staff overrode) are let through, because a real
// address Google doesn't know still has to be deliverable. Tighten by requiring a
// Places selection if abuse ever shows up.
export async function assertDeliverable(
	order: Order,
	config: FranchiseFeatureConfig<"delivery"> | null,
): Promise<void> {
	if (order.delivery_lat == null || order.delivery_lng == null) return;
	if (config?.max_delivery_radius_miles == null) return;

	const location = await fetchLocation(order.location_id);
	if (location.lat == null || location.lng == null) {
		// Misconfiguration, not an intentional skip — without it the radius silently
		// stops being enforced.
		console.warn(
			`[DELIVERY] Location ${order.location_id} has no coordinates; skipping radius check.`,
		);
		return;
	}

	const inRange = isWithinDeliveryRadius(
		{ lat: location.lat, lng: location.lng },
		{ lat: order.delivery_lat, lng: order.delivery_lng },
		config.max_delivery_radius_miles,
	);
	if (!inRange) {
		throw new Error(
			`Delivery address is outside the ${config.max_delivery_radius_miles} mile delivery radius.`,
		);
	}
}

/** Delivery config plus the straight-line miles from the location, for a delivery order. */
async function resolveDeliveryContext(
	order: Order,
	db: SupabaseClient,
): Promise<{
	config: FranchiseFeatureConfig<"delivery"> | null;
	miles: number | null;
}> {
	const franchiseId = await getFranchiseIdForLocation({
		locationId: order.location_id,
		supabaseClient: db,
	});
	if (!franchiseId) {
		console.warn(
			`[DELIVERY] No franchise for location ${order.location_id}; delivery config unavailable.`,
		);
		return { config: null, miles: null };
	}

	const config = await getFranchiseFeatureConfig(franchiseId, "delivery");
	if (order.delivery_lat == null || order.delivery_lng == null) {
		return { config, miles: null };
	}

	const location = await fetchLocation(order.location_id);
	const miles =
		location.lat == null || location.lng == null
			? null
			: distanceInMiles(
					{ lat: location.lat, lng: location.lng },
					{ lat: order.delivery_lat, lng: order.delivery_lng },
				);

	return { config, miles };
}

export async function processNewOrder(
	order: Order,
	supabase: any,
	options?: { staging?: boolean },
): Promise<Order> {
	order.items = await repriceOrder(order.items);

	try {
		if (order.type_id === ORDER_STORE_CONSTANTS.ORDER_TYPE.DELIVERY) {
			const delivery = await resolveDeliveryContext(order, supabase);
			await assertDeliverable(order, delivery.config);
			// Recomputed from the franchise's config rather than trusted from the client.
			order.delivery_fee = calculateDeliveryFee(delivery.config, delivery.miles);
		} else {
			order.delivery_fee = 0;
		}

		const {
			total,
			subtotal,
			discount,
			service_fee: serviceFee,
			delivery_fee: deliveryFee,
			tax,
		} = calculateCharges(order, await resolvePromotion(order, supabase));

		const customerId = await getOrCreateCustomerID(order, supabase);

		const shouldOptInMarketing = order.customer.allow_marketing === true;

		const franchise_id = await getFranchiseIdForLocation({
			locationId: order.location_id,
			supabaseClient: supabase,
		});

		if (!franchise_id)
			throw new Error("Failed to get franchise ID for location");

		if (shouldOptInMarketing && customerId) {
			await upsertMarketingConsent({
				franchiseId: franchise_id,
				customerId,
				channels: CHECKOUT_MARKETING_CHANNELS,
				status: "subscribed",
				consentSource: "checkout_checkbox",
				supabaseClient: supabase,
			});
		}

		let isCatering = false;
		const cateringBaseItemIds = await getCateringBaseItemIds(supabase, Number(franchise_id));
		isCatering = isCateringOrder(order, cateringBaseItemIds);

		const timePlaced = new Date();

		// Guest customer with a typed name: stash it in meta so the UI can render
		// "John" instead of the shared anon "Customer" record. The customer row
		// itself stays the guest because there's no phone to link them to.
		const typedFirst = order.customer.first_name?.trim();
		const typedLast = order.customer.last_name?.trim();
		const typedName = [typedFirst, typedLast].filter(Boolean).join(" ");
		const shouldOverrideName =
			isGuestCustomer(order.customer) && typedName && typedName !== "Customer";
		const meta = shouldOverrideName
			? { ...(order.meta ?? {}), name_override: typedName }
			: (order.meta ?? null);

		const { data: orderData, error: orderError } = await supabase
			.from("orders")
			.insert([
				{
					customer_id: customerId,
					meta,
					location_id: order.location_id,
					order_type_id: order.type_id,
					order_method: order.method_id,
					time_placed: timePlaced.toISOString(),
					subtotal,
					order_code: generateOrderCode(),
					promo_code: order.promo_code || null,
					time_requested: orderTimeRequestedToDbTimestamptz(
						order.time_requested,
						timePlaced,
					),
					order_status:
						(options?.staging || isCatering) // TODO: make this cleaner
							? ORDER_STORE_CONSTANTS.ORDER_STATUS.STAGING
							: ORDER_STORE_CONSTANTS.ORDER_STATUS.PREPARING,
					is_catering: isCatering ?? false,
					total,
					tax,
					service_fee: serviceFee,
					discount,
					delivery_address: order.delivery_address?.trim() || null,
					delivery_fee: deliveryFee || null,
					delivery_lat: order.delivery_lat ?? null,
					delivery_lng: order.delivery_lng ?? null,
				},
			])
			.select("*")
			.single();

		if (orderError) throw orderError;
		const orderId = orderData.order_id;

		if (isCatering) {
			const itemIds = order.items.map((i) => i.item_id);
			const itemComponents = await getComponents(supabase, itemIds, true);
			order.items = processOrderComponents(order.items, itemComponents);
		}

		await insertOrderItems(orderId, order.items, supabase);
		console.log(`[ORDER] Successfully processed order ${orderId} to database`);

		// Inventory deduction happens on order completion (payment confirmed), not here.
		return {
			...order,
			order_id: orderId,
			order_code: orderData.order_code,
			franchise_id: franchise_id,
			is_catering: orderData.is_catering,
			time_placed: new Date(orderData.time_placed),
			customer: { ...order.customer, customer_id: customerId },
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
					charge_id: null,
					charge_status: charge.charge_status ?? 2,
					stripe_customer_id: charge.stripe_customer_id ?? null,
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
 * Updates charge record with specified fields
 */
export async function updateCharge(
	chargeId: number,
	charge: Partial<Charge>,
): Promise<Charge> {
	const { data } = await supabase
		.from("charges")
		.update(charge)
		.eq("id", chargeId)
		.select()
		.single()
		.throwOnError();

	return ChargeSchema.parse(data) as Charge;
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
		const order = await fetchOrder(orderId);
		if (!order) throw new Error(`Order ${orderId} not found`);

		// Coerce DB/JSON types: PostgREST may return bigint/numeric as strings; strict
		// `=== 1` would drop every charge and leave amountPaid=0 → false "partially paid".
		const charges = order.charges ?? [];
		const amountPaid = charges
			.filter((charge) => Number(charge.charge_status) === 1)
			.reduce((sum, charge) => sum + Number(charge.total ?? 0), 0);
		const orderTotal = Number(order.total ?? 0);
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
 * The order-level promotion the order claims, loaded from the database. The only
 * thing the server needs that `calculateCharges` can't do itself — it is pure,
 * and promo rows live in Postgres.
 *
 * Item-level promos need no lookup: they are already priced onto the items as
 * `discount_amount`, which `resolveCartDiscount` reads directly.
 */
export async function resolvePromotion(
	order: Order,
	supabaseClient?: SupabaseClient,
): Promise<Promotion | undefined> {
	if (!order.promo_code) return undefined;
	const promotions = await getPromotionsFromOrder(order, supabaseClient ?? supabase);
	return promotions.find((p) => String(p.id) === order.promo_code);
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
): {
	chargeSubtotal: number;
	chargeTax: number;
	chargeFee: number;
	chargeDeliveryFee: number;
} {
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
	const deliveryFeeAlreadyCharged = settledCharges.reduce(
		(sum, c) => sum + (c.delivery_fee ?? 0),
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
	remaining -= chargeFee;

	const chargeDeliveryFee = Math.min(
		remaining,
		(order.delivery_fee ?? 0) - deliveryFeeAlreadyCharged,
	);

	return { chargeSubtotal, chargeTax, chargeFee, chargeDeliveryFee };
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
	const backendEvent = createBackendLog("main_service");

	const { data: orderPlacedEvent } = await supabase
		.from("events")
		.select("anonymous_id, customer_id, franchise_id, location_id")
		.eq("event_name", "order.placed")
		.eq("payload->>orderId", String(orderId))
		.order("created_at", { ascending: false })
		.limit(1)
		.single();

	backendEvent.context({
		anonymous_id: orderPlacedEvent?.anonymous_id ?? null,
		customer_id: orderPlacedEvent?.customer_id ?? null,
		franchise_id: orderPlacedEvent?.franchise_id ?? null,
		location_id: orderPlacedEvent?.location_id ?? null,
	});
	const franchiseId = Number(orderPlacedEvent?.franchise_id);
	const locationId = Number(orderPlacedEvent?.location_id);
	if (franchiseId && locationId) {
		backendEvent.info(orderEvents.paid, { orderId, franchiseId, locationId, paymentMethod });
	}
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

export async function createSetupIntentForCatering(
	stripeAccountId: string,
	orderId: number,
	chargeId: number,
): Promise<{ setupIntent: Stripe.SetupIntent; stripeCustomerId: string }> {
	const customer = await stripe.customers.create(
		{ metadata: { order_id: orderId.toString() } },
		{ stripeAccount: stripeAccountId },
	);

	const setupIntent = await stripe.setupIntents.create(
		{
			customer: customer.id,
			usage: "off_session",
			payment_method_types: ["card"],
			metadata: {
				order_id: orderId.toString(),
				charge_id: chargeId.toString(),
			},
		},
		{ stripeAccount: stripeAccountId },
	);

	return { setupIntent, stripeCustomerId: customer.id };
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

export async function linkAnonToCustomer({
	client,
	anonId,
	customerId,
	locationId,
}: {
	client: SupabaseClient;
	anonId: string;
	customerId: number;
	locationId: number;
}) {
	console.log(
		`[LINK_ANON_TO_CUSTOMER] Linking anon ${anonId} -> customer ${customerId}`,
	);

	const { error } = await client
		.from("events")
		.update({
			customer_id: customerId,
			location_id: locationId,
		})
		.eq("anonymous_id", anonId)
		.or("customer_id.is.null,location_id.is.null");

	if (error) {
		console.error(`[LINK_ANON_TO_CUSTOMER] Error: ${error.message}`);
		throw error;
	}

	console.log(`[LINK_ANON_TO_CUSTOMER] Done`);
}
