/**
 * Zorgo utility functions organized by operation type
 * Consolidates all business logic and utility functions in one place
 */

import Stripe from "stripe";
import { v4 as uuidv4 } from "uuid";
import { addMinutes } from "date-fns";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { OrderedItemData, PostData } from "@zorgo/shared";
import { redis, supabase } from "./clients";
import { Order, OrderItem } from "./types";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

// === DATABASE OPERATIONS ===

export async function getStripeAccountIdForLocation(
  locationId: number
): Promise<string> {
  try {
    console.log(
      `[STRIPE] Fetching Stripe account for location ID: ${locationId}`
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
        `Location not found for ID: ${locationId}. Please check if this location exists in the database.`
      );
    }

    if (!locationData.stripe_account_id) {
      console.error(
        `[STRIPE] Location ${locationId} exists but has no stripe_account_id`
      );
      throw new Error(
        `Location ${locationId} exists but has no Stripe account configured. Please set up the Stripe account for this location.`
      );
    }

    console.log(
      `[STRIPE] Found Stripe account ID: ${locationData.stripe_account_id}`
    );
    return locationData.stripe_account_id;
  } catch (err: any) {
    console.error(
      `[STRIPE] Error fetching Stripe Account ID for location ${locationId}:`,
      err.message
    );
    throw new Error(`Failed to fetch Stripe account ID - ${err.message}`);
  }
}

export async function fetchAndFormatCart(
  supabase: SupabaseClient,
  id: string
): Promise<{
  cart: OrderedItemData[];
  timeRequested: number;
  location: number;
  promotion_id?: number;
  firstName?: string;
  lastName?: string;
  phone?: string;
}> {
  try {
    console.log("id", id);

    let { data, error } = await supabase
      .from("temporary_orders")
      .select("*")
      .eq("temporary_order_id", id)
      .limit(1)
      .single();

    if (error) {
      throw new Error(`Error fetching data: ${error.message}`);
    }

    if (!data || data.length === 0) {
      throw new Error("No data retrieved from Supabase");
    }

    console.log(`[FETCH_CART LOG] Raw database data:`, {
      first_name: data.first_name,
      last_name: data.last_name,
      phone: data.phone,
      cart_length: data.cart?.length || 0,
      promotion_id: data.promotion_id,
    });

    const formattedResult = {
      cart: data.cart,
      timeRequested: data.time_requested,
      location: data.location_id,
      promotion_id: data.promotion_id,
      firstName: data.first_name || null,
      lastName: data.last_name || null,
      phone: data.phone || null,
    };

    console.log(`[FETCH_CART LOG] Formatted result:`, {
      firstName: formattedResult.firstName,
      lastName: formattedResult.lastName,
      phone: formattedResult.phone,
      cart_length: formattedResult.cart?.length || 0,
    });

    return formattedResult;
  } catch (err) {
    console.error(err);
    throw new Error("Failed to fetch and format cart data");
  }
}

export async function sendCartData(
  supabase: SupabaseClient,
  postData: PostData
) {
  try {
    if (!postData.cart || postData.cart.length === 0) {
      console.error("Cart is empty");
      throw new Error("Cart is empty");
    }

    const { data: orderData, error: orderError } = await supabase
      .from("orders")
      .insert([
        {
          location_id: postData.location_id,
          customer_id: postData.customer_id,
          time_requested: postData.time_requested,
          location: postData.location,
          is_pickup: postData.is_pickup,
          status_id: postData.status_id,
          promotion_id: postData.promotion_id,
        },
      ])
      .select("order_id, time_placed, time_requested")
      .single();

    if (orderError) {
      console.error("Error creating order:", orderError.message);
      throw new Error("Failed to create new order");
    }

    console.log("Order created successfully:", orderData);

    const itemsToInsert = postData.cart.map((item) => ({
      order_id: orderData.order_id,
      item_id: item.item_id,
      quantity: item.quantity,
      comments: item.comments || "",
    }));

    const { data: insertedItems, error: itemsError } = await supabase
      .from("ordered_items")
      .insert(itemsToInsert)
      .select("ordered_item_id");

    if (itemsError) {
      console.error("Error inserting cart items:", itemsError.message);

      const { error: cleanupError } = await supabase
        .from("orders")
        .delete()
        .eq("order_id", orderData.order_id);

      if (cleanupError) {
        console.error("Error cleaning up order:", cleanupError.message);
      }

      throw new Error("Failed to insert cart items");
    }

    console.log("Cart items inserted successfully");

    const modificationsToInsert = postData.cart.flatMap((item, i) =>
      item.modifications.map((mod) => ({
        ordered_item_id: insertedItems[i].ordered_item_id,
        modification_id: mod.modification_id,
      }))
    );

    const { error: modsError } = await supabase
      .from("modified_ordered_items")
      .insert(modificationsToInsert);

    if (modsError) {
      console.error("Error inserting modifications:", modsError.message);
      throw new Error("Failed to insert modifications");
    }

    const readyTime = addMinutes(
      orderData.time_placed,
      orderData.time_requested
    );
    console.log(
      "Order processing completed successfully. Ready time:",
      readyTime
    );

    return orderData;
  } catch (error) {
    console.error("Unexpected error in sendCartData:", error);
    throw error;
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

    // Store with 1 hour expiry (3600 seconds)
    await redis.setex(redisKey, 3600, JSON.stringify(orderData));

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

    const parsedOrder = JSON.parse(orderData as string);
    console.log(`[ORDER] Retrieved order from Redis with key: ${redisKey}`);
    return parsedOrder;
  } catch (error) {
    console.error("[ORDER] Failed to retrieve order from Redis:", error);
    return null;
  }
}

// === DATABASE PROCESSING ===

export async function processOrderToDatabase(
  order: Order,
  supabase: any
): Promise<number> {
  try {
    // 1. Create or find customer
    let customerId = order.customer.customer_id;

    if (!customerId) {
      // Try to find existing customer by phone
      const { data: existingCustomer } = await supabase
        .from("customers")
        .select("customer_id")
        .eq("phone_number", order.customer.phone)
        .single();

      if (existingCustomer) {
        customerId = existingCustomer.customer_id;
      } else {
        // Create new customer
        const { data: newCustomer, error: customerError } = await supabase
          .from("customers")
          .insert([
            {
              first_name: order.customer.first_name,
              last_name: order.customer.last_name,
              phone_number: order.customer.phone,
              email: order.customer.email,
            },
          ])
          .select("customer_id")
          .single();

        if (customerError) throw customerError;
        customerId = newCustomer.customer_id;
      }
    }

    // 2. Create main order
    const { data: orderData, error: orderError } = await supabase
      .from("orders")
      .insert([
        {
          customer_id: customerId,
          location_id: order.location_id,
          order_type_id: order.type_id,
          order_method: order.method_id,
          time_placed: new Date().toISOString(),
          order_status: 1, // pending/confirmed
        },
      ])
      .select("order_id")
      .single();

    if (orderError) throw orderError;
    const orderId = orderData.order_id;

    // 3. Process each order item
    for (const orderItem of order.items) {
      await processOrderItem(supabase, orderId, orderItem, null);
    }

    console.log(`[ORDER] Successfully processed order ${orderId} to database`);
    return orderId;
  } catch (error) {
    console.error("[ORDER] Failed to process order to database:", error);
    throw new Error(`Database processing failed: ${error}`);
  }
}

async function processOrderItem(
  supabase: any,
  orderId: number,
  orderItem: OrderItem,
  parentOrderItemId: number | null
): Promise<number> {
  // Insert order item
  const { data: orderItemData, error: orderItemError } = await supabase
    .from("order_items")
    .insert([
      {
        order_id: orderId,
        item_id: orderItem.item_id,
        quantity: orderItem.quantity,
        price_at_order: orderItem.price,
        parent_order_item_id: parentOrderItemId,
      },
    ])
    .select("order_item_id")
    .single();

  if (orderItemError) throw orderItemError;
  const orderItemId = orderItemData.order_item_id;

  // Process rule selections
  for (const ruleSelection of orderItem.selections) {
    for (const selection of ruleSelection.selections) {
      if (selection.type === "component") {
        // Insert component selection
        await supabase.from("order_item_selected_components").insert([
          {
            order_item_id: orderItemId,
            rule_id: ruleSelection.rule_id,
            component_id: selection.id,
            quantity: selection.quantity,
            upcharge_price: selection.upcharge,
            serving_price: selection.upcharge, // Simplified - could be different
          },
        ]);
      } else if (selection.type === "item") {
        // Insert item selection and create child order item
        await supabase.from("order_item_selected_items").insert([
          {
            order_item_id: orderItemId,
            rule_id: ruleSelection.rule_id,
            item_id: selection.id,
            quantity: selection.quantity,
            upcharge_price: selection.upcharge,
            serving_price: selection.upcharge, // Simplified
          },
        ]);

        // Create child order item for selected item
        const childOrderItem: OrderItem = {
          item_id: selection.id,
          quantity: selection.quantity,
          price: 0, // Price handled in parent's selection table
          components: [],
          selections: [],
          attached_items: [],
        };
        await processOrderItem(supabase, orderId, childOrderItem, orderItemId);
      }
    }
  }

  // Process order item components for inventory tracking
  for (const component of orderItem.components) {
    await supabase.from("order_item_components").insert([
      {
        order_item_id: orderItemId,
        component_id: component.component_id,
        quantity_servings: component.servings_per_item * orderItem.quantity,
        is_base: component.is_base,
      },
    ]);
  }

  // Process attached items (combos)
  if (orderItem.attached_items) {
    for (const attachedItem of orderItem.attached_items) {
      await processOrderItem(supabase, orderId, attachedItem, orderItemId);
    }
  }

  return orderItemId;
}

// === DATABASE FETCHING FOR EMAIL ===

export async function getRestaurantInfo(
  supabase: any,
  locationId: number
): Promise<any> {
  try {
    const { data, error } = await supabase
      .from("locations")
      .select(
        `
        location_name,
        address,
        phone,
        franchises (
          franchise_name,
          logo_url,
          primary_color
        )
      `
      )
      .eq("location_id", locationId)
      .single();

    if (error) throw error;

    return {
      name: data.franchises?.franchise_name || "Restaurant",
      locationName: data.location_name || `Location ${locationId}`,
      logoUrl: data.franchises?.logo_url,
      primaryColor: data.franchises?.primary_color,
      address: data.address,
      phone: data.phone,
    };
  } catch (error) {
    console.warn("[EMAIL] Failed to fetch restaurant info:", error);
    return {
      name: "Restaurant",
      locationName: `Location ${locationId}`,
    };
  }
}

export async function getItemDetails(
  supabase: any,
  itemIds: number[]
): Promise<Map<number, any>> {
  try {
    const { data, error } = await supabase
      .from("items")
      .select("item_id, name")
      .in("item_id", itemIds);

    if (error) throw error;

    const itemMap = new Map();
    data.forEach((item: any) => {
      itemMap.set(item.item_id, item.name);
    });

    return itemMap;
  } catch (error) {
    console.warn("[EMAIL] Failed to fetch item details:", error);
    return new Map();
  }
}

export async function getComponentDetails(
  supabase: any,
  componentIds: number[]
): Promise<Map<number, any>> {
  try {
    const { data, error } = await supabase
      .from("components")
      .select("id, name")
      .in("id", componentIds);

    if (error) throw error;

    const componentMap = new Map();
    data.forEach((component: any) => {
      componentMap.set(component.id, component.name);
    });

    return componentMap;
  } catch (error) {
    console.warn("[EMAIL] Failed to fetch component details:", error);
    return new Map();
  }
}

export async function getRuleDetails(
  supabase: any,
  ruleIds: number[]
): Promise<Map<number, any>> {
  try {
    const { data, error } = await supabase
      .from("item_rules")
      .select("rule_id, group_name")
      .in("rule_id", ruleIds);

    if (error) throw error;

    const ruleMap = new Map();
    data.forEach((rule: any) => {
      ruleMap.set(rule.rule_id, rule.group_name);
    });

    return ruleMap;
  } catch (error) {
    console.warn("[EMAIL] Failed to fetch rule details:", error);
    return new Map();
  }
}

// === EMAIL OPERATIONS ===

export async function sendOrderConfirmation(
  order: Order,
  orderId: number,
  supabase: any
): Promise<void> {
  try {
    const { Resend } = await import("resend");
    const { render } = await import("@react-email/render");
    const resend = new Resend(process.env.RESEND_API_KEY);

    if (!order.customer.email) {
      console.log("[EMAIL] No email address provided, skipping email");
      return;
    }

    // Fetch restaurant information
    const restaurant = await getRestaurantInfo(supabase, order.location_id);

    // Collect all item and component IDs
    const allItemIds = new Set<number>();
    const allComponentIds = new Set<number>();
    const allRuleIds = new Set<number>();

    function collectIds(items: any[]) {
      for (const item of items) {
        allItemIds.add(item.item_id);

        for (const component of item.components) {
          allComponentIds.add(component.component_id);
        }

        for (const ruleSelection of item.selections) {
          allRuleIds.add(ruleSelection.rule_id);
          for (const selection of ruleSelection.selections) {
            if (selection.type === "item") {
              allItemIds.add(selection.id);
            } else if (selection.type === "component") {
              allComponentIds.add(selection.id);
            }
          }
        }

        if (item.attached_items) {
          collectIds(item.attached_items);
        }
      }
    }

    collectIds(order.items);

    // Fetch all necessary data
    const [itemMap, componentMap, ruleMap] = await Promise.all([
      getItemDetails(supabase, Array.from(allItemIds)),
      getComponentDetails(supabase, Array.from(allComponentIds)),
      getRuleDetails(supabase, Array.from(allRuleIds)),
    ]);

    // Convert order items to email format
    function convertOrderItems(items: any[]): any[] {
      return items.map((item) => {
        const itemTotal = item.price * item.quantity;
        const selectionsTotal = item.selections.reduce(
          (sum: number, ruleSelection: any) => {
            return (
              sum +
              ruleSelection.selections.reduce(
                (ruleSum: number, selection: any) => {
                  return ruleSum + selection.upcharge * selection.quantity;
                },
                0
              )
            );
          },
          0
        );

        return {
          name: itemMap.get(item.item_id) || `Item ${item.item_id}`,
          quantity: item.quantity,
          basePrice: item.price,
          totalPrice: itemTotal + selectionsTotal,
          notes: item.notes,
          selections: item.selections.map((ruleSelection: any) => ({
            ruleName:
              ruleMap.get(ruleSelection.rule_id) ||
              `Rule ${ruleSelection.rule_id}`,
            items: ruleSelection.selections.map((selection: any) => ({
              name:
                selection.type === "item"
                  ? itemMap.get(selection.id) || `Item ${selection.id}`
                  : componentMap.get(selection.id) ||
                    `Component ${selection.id}`,
              quantity: selection.quantity,
              upcharge: selection.upcharge,
            })),
          })),
          attachedItems: item.attached_items
            ? convertOrderItems(item.attached_items)
            : undefined,
        };
      });
    }

    const emailOrderItems = convertOrderItems(order.items);

    // Calculate totals
    const subtotal = order.items.reduce((sum, item) => {
      let itemTotal = item.price * item.quantity;
      for (const ruleSelection of item.selections) {
        for (const selection of ruleSelection.selections) {
          itemTotal += selection.upcharge * selection.quantity;
        }
      }
      return sum + itemTotal;
    }, 0);

    const tax = Math.floor(subtotal * 0.06); // 6% tax
    const total = subtotal + tax;

    // Prepare email template props
    const templateProps = {
      customerName: `${order.customer.first_name} ${order.customer.last_name}`,
      restaurant,
      orderItems: emailOrderItems,
      subtotal,
      tax,
      total,
      readyTime: order.requested_time
        ? new Date(order.requested_time * 1000).toLocaleTimeString()
        : "Soon",
      orderNumber: orderId.toString(),
    };

    // Import and render email template
    const { default: OrderConfirmationTemplate } = await import(
      "./OrderConfirmationTemplate"
    );
    const emailHtml = await render(OrderConfirmationTemplate(templateProps));

    const { data, error } = await resend.emails.send({
      from: process.env.FROM_EMAIL || "orders@zorgo.app",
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
      data?.id
    );
  } catch (error) {
    console.error("[EMAIL] Error sending order confirmation:", error);
    throw new Error(`Email sending failed: ${error}`);
  }
}

// === STRIPE/PAYMENT OPERATIONS ===

export function calculateApplicationFee(
  amount: number,
  methodId: number
): number {
  // Method IDs: 1=kiosk, 2=pos, 3=online, etc.
  switch (methodId) {
    case 1: // Kiosk
    case 2: // POS
      return Math.floor(0.01 * amount); // 1%
    case 3: // Online
      return Math.floor(0.02 * amount); // 2%
    default:
      return Math.floor(0.01 * amount); // Default 1%
  }
}

export async function createPaymentIntent(
  amount: number,
  redisKey: string,
  locationId: number,
  methodId: number,
  stripeAccountId: string
): Promise<Stripe.PaymentIntent> {
  const applicationFeeAmount = calculateApplicationFee(amount, methodId);

  console.log("Creating PaymentIntent:");
  console.log(`  Amount: ${amount} cents`);
  console.log(`  Redis Key: ${redisKey}`);
  console.log(`  Location ID: ${locationId}`);
  console.log(`  Method ID: ${methodId}`);
  console.log(`  Application Fee: ${applicationFeeAmount} cents`);

  try {
    const paymentIntentParams: Stripe.PaymentIntentCreateParams = {
      amount,
      currency: "usd",
      payment_method_types: ["card_present"],
      capture_method: "automatic",
      metadata: {
        redis_key: redisKey,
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
      { stripeAccount: stripeAccountId }
    );

    console.log("PaymentIntent created:", paymentIntent.id);
    return paymentIntent;
  } catch (err: any) {
    console.error("Stripe PaymentIntent error:", err.message);
    throw new Error(`Failed to create payment intent - ${err.message}`);
  }
}
