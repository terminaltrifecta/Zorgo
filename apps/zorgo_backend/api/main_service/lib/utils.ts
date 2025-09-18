/**
 * Zorgo utility functions organized by operation type
 * Consolidates all business logic and utility functions in one place
 */

import Stripe from "stripe";
import { v4 as uuidv4 } from "uuid";
import { addMinutes } from "date-fns";
import type { SupabaseClient } from "@supabase/supabase-js";
import { redis, supabase } from "./clients";
<<<<<<< HEAD
import { Customer, Order, OrderItem } from "./types";
=======
import { Component, Customer, Order, OrderItem } from "./types";
import { resend } from "./clients";
import { render } from "@react-email/render";
import OrderConfirmationEmail from "./OrderConfirmationEmail";
>>>>>>> amigos-to-transition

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
<<<<<<< HEAD
      orderDataType: typeof orderData
=======
      orderDataType: typeof orderData,
>>>>>>> amigos-to-transition
    });

    // Test JSON serialization before storing
    try {
      const testJson = JSON.stringify(orderData);
<<<<<<< HEAD
      console.log(`[ORDER] JSON serialization test successful, length: ${testJson.length}`);
=======
      console.log(
        `[ORDER] JSON serialization test successful, length: ${testJson.length}`
      );
>>>>>>> amigos-to-transition
    } catch (jsonError) {
      console.error(`[ORDER] JSON serialization failed:`, jsonError);
      throw new Error(`Order cannot be serialized to JSON: ${jsonError}`);
    }

    // Store with 1 hour expiry (3600 seconds)
    // Upstash Redis handles serialization automatically, so don't JSON.stringify
    await redis.setex(redisKey, 3600, orderData);

    console.log(`[ORDER] Stored order in Redis with key: ${redisKey}`);
    return key;
  } catch (error) {
    console.error("[ORDER] Failed to store order in Redis:", error);
    throw new Error(`Redis storage failed: ${error}`);
  }
}

export async function getOrderFromRedis(key: string): Promise<Order | null> {
  try {
<<<<<<< HEAD
    // Handle both short keys and full Redis keys
    const redisKey = key.startsWith('payment_order:') ? key : `payment_order:${key}`;
=======
    const redisKey = `payment_order:${key}`;
>>>>>>> amigos-to-transition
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
<<<<<<< HEAD
      dataPreview: orderData ? String(orderData).substring(0, 100) : 'null'
=======
      dataPreview: orderData ? String(orderData).substring(0, 100) : "null",
>>>>>>> amigos-to-transition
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

export const createCustomer = async (customer: Customer): Promise<number> => {
  // Explicitly specify only the columns we want to insert
  const customerData = {
    first_name: customer.first_name,
    last_name: customer.last_name,
    email: customer.email,
<<<<<<< HEAD
    phone_number: parseInt(customer.phone, 10)
=======
    phone_number: parseInt(customer.phone, 10),
>>>>>>> amigos-to-transition
  };

  const { data: customerResult, error: customerError } = await supabase
    .from("customers")
    .insert([customerData])
    .select("customer_id")
    .single();

  if (customerError) throw customerError;
  return customerResult.customer_id;
<<<<<<< HEAD
}
=======
};
>>>>>>> amigos-to-transition

export async function processOrderToDatabase(
  order: Order,
  supabase: any
): Promise<number> {
  try {
<<<<<<< HEAD
    // Handle missing customer by creating a default one
    let customerId: number;

    if (order.customer) {
      // Handle both customer as object and customer as array
      let customerData: Customer;

      if (Array.isArray(order.customer)) {
        // Customer is an array, take the first one
        customerData = order.customer[0];
        console.log("Customer was array, using first element:", customerData);
      } else {
        // Customer is an object
        customerData = order.customer;
        console.log("Customer was object:", customerData);
      }

      customerId = customerData.customer_id ? customerData.customer_id : await createCustomer(customerData);
    } else {
      // Create default customer for testing
      const defaultCustomer: Customer = {
        first_name: "Test",
        last_name: "Customer",
        phone: "5551234567",
        email: "test@example.com"
      };
      customerId = await createCustomer(defaultCustomer);
    }

    console.log("Order data:", order);

    // Map order fields to database schema (don't spread the entire order object)
    const orderData = {
      customer_id: customerId,
      // Coerce to number in case caller passed strings
      location_id: Number(order.location_id),
      order_type_id: order.type_id || 1, // Default to pickup (1) if missing
      order_method: order.method_id,
      time_placed: new Date().toISOString(),
      // time_requested is timestamptz; derive from unix seconds if provided
      time_requested: order.requested_time ? new Date(order.requested_time * 1000).toISOString() : null,
      order_status: 1,
    } as const;

    console.log("constructed order data:", orderData);

    const { data: orderResult, error: orderError } = await supabase
      .from("orders")
      .insert(orderData)
=======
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
>>>>>>> amigos-to-transition
      .select("order_id")
      .single();

    if (orderError) throw orderError;
<<<<<<< HEAD
    const orderId = orderResult.order_id;

    // Build a set of all item_ids we will create order_items for (including selections/attached)
    const allItemIds = new Set<number>();
    const collectItemIds = (items: OrderItem[]) => {
      for (const it of items) {
        allItemIds.add(it.item_id);
        // From rule selections, collect selected items
        for (const ruleSel of it.selections || []) {
          for (const sel of ruleSel.selections || []) {
            if (sel.type === "item") {
              allItemIds.add(sel.id);
            }
          }
        }
        // Recurse into attached items
        if (it.attached_items && it.attached_items.length > 0) {
          collectItemIds(it.attached_items);
        }
      }
    };
    collectItemIds(order.items);

    // Fetch base prices for all referenced items
    const itemPriceMap = await getItemPrices(Array.from(allItemIds));

    // 3. Process each order item
    for (const orderItem of order.items) {
      await processOrderItem(supabase, orderId, orderItem, null, itemPriceMap);
=======
    const orderId = orderData.order_id;

    // 3. Process each order item
    for (const orderItem of order.items) {
      await processOrderItem(supabase, orderId, orderItem);
>>>>>>> amigos-to-transition
    }

    console.log(`[ORDER] Successfully processed order ${orderId} to database`);
    return orderId;
  } catch (error) {
    console.error("[ORDER] Failed to process order to database:", error);
<<<<<<< HEAD
    throw new Error(`Database processing failed: ${(error as any).message}`);
=======
    throw new Error(`Database processing failed: ${error}`);
>>>>>>> amigos-to-transition
  }
}

async function processOrderItem(
  supabase: any,
  orderId: number,
<<<<<<< HEAD
  orderItem: OrderItem,
  parentOrderItemId: number | null,
  itemPriceMap: Map<number, number>
): Promise<number> {
  // Resolve price_at_order from DB base price times quantity. Upcharges are tracked separately.
  const baseItemPrice = itemPriceMap.get(orderItem.item_id);
  const priceAtOrder = (baseItemPrice || 0) * (orderItem.quantity || 0);

  // Insert order item (only valid columns; include order_id)
=======
  orderItem: OrderItem
): Promise<number> {
  // Insert order item
>>>>>>> amigos-to-transition
  const { data: orderItemData, error: orderItemError } = await supabase
    .from("order_items")
    .insert([
      {
        order_id: orderId,
        item_id: orderItem.item_id,
        quantity: orderItem.quantity,
<<<<<<< HEAD
        price_at_order: priceAtOrder,
        comments: orderItem.notes,
=======
        price_at_order: orderItem.price,
>>>>>>> amigos-to-transition
      },
    ])
    .select("order_item_id")
    .single();

  if (orderItemError) throw orderItemError;
  const orderItemId = orderItemData.order_item_id;

<<<<<<< HEAD
  // Process rule selections
  for (const ruleSelection of (orderItem.selections ?? [])) {
    for (const selection of (ruleSelection.selections ?? [])) {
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
          price: 0, // Price handled via price_at_order and selection tables
          components: [],
          selections: [],
          attached_items: [],
        };
        await processOrderItem(supabase, orderId, childOrderItem, orderItemId, itemPriceMap);
      }
    }
  }

  // Process order item components for inventory tracking
  for (const component of (orderItem.components ?? [])) {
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
      await processOrderItem(supabase, orderId, attachedItem, orderItemId, itemPriceMap);
    }
  }
=======
  const orderItemComponents = orderItem.components.map((component) => ({
    order_item_id: orderItemId,
    component_id: component.component_id,
    quantisy_servings: component.servings_per_item * orderItem.quantity,
    is_base: component.is_base,
  }));

  const orderItemRuleComponents =
    orderItem.selections &&
    orderItem.selections.flatMap(async (selectionGroup) => {
      selectionGroup.selections.flatMap(async (selection) => {
        // each individual selection
        if (selection.type === "component") {
          // should already be accounted for in the compoennts array of the order item
        } else {
          // its an item, get all components for that items selection.id
          const { data, error } = await supabase
            .from("item_components")
            .select(
              `
                servings_per_item,
                component_id,
                components (
                  id,
                  name,
                  component_type_id,
                  serving_weight,
                  in_container
                )
              `
            )
            .eq("item_id", selection.id);

          const filteredComponents = data.map((component: Component) => ({
            order_item_id: orderItemId,
            component_id: component.component_id,
            quantity_servings: component.servings_per_item * orderItem.quantity,
            is_base: true,
          }));

          return filteredComponents;
        }
      });
    });

  const allComponents = orderItemRuleComponents
    ? [...orderItemComponents, ...orderItemRuleComponents]
    : orderItemComponents;

  await supabase.from("order_item_components").insert(allComponents);

  // For now, the database listening system should isten to combos / rules without having to solely rely on the order items table.

  // // Process attached items (combos)
  // if (orderItem.attached_items) {
  //   for (const attachedItem of orderItem.attached_items) {
  //     await processOrderItem(supabase, orderId, attachedItem);
  //   }
  // }
>>>>>>> amigos-to-transition

  return orderItemId;
}

<<<<<<< HEAD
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
    // Check if customer exists and has required fields
    if (!order.customer || !order.customer.email) {
      console.log("[EMAIL] No customer or email address provided, skipping email");
      return;
    }

    const { Resend } = await import("resend");
    const { render } = await import("@react-email/render");
    const resend = new Resend(process.env.RESEND_API_KEY);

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
      const itemTotal = item.price * item.quantity;
      const selectionsTotal = item.selections.reduce(
        (ruleSum: number, ruleSelection: any) => {
          return (
            ruleSum +
            ruleSelection.selections.reduce(
              (selectionSum: number, selection: any) => {
                return selectionSum + selection.upcharge * selection.quantity;
              },
              0
            )
          );
        },
        0
      );
      return sum + itemTotal + selectionsTotal;
    }, 0);

    const tax = Math.floor(subtotal * 0.0825); // 8.25% tax rate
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
=======
// === EMAIL OPERATIONS ===

export async function sendOrderConfirmation(order: Order): Promise<void> {
  try {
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
    const subtotal = order.items.reduce((sum, item) => {
      const itemTotal = item.price * item.quantity;
      const selectionsTotal =
        item.selections?.reduce((ruleSum, ruleSelection) => {
          return (
            ruleSum +
            ruleSelection.selections.reduce((selSum, selection) => {
              return selSum + selection.upcharge * selection.quantity;
            }, 0)
          );
        }, 0) || 0;
      return sum + itemTotal + selectionsTotal;
    }, 0);

    const tax = Math.floor(subtotal * 0.06); // michigan state tax
    const total = subtotal + tax;

    // 2. Prepare data for React template
    const templateProps = {
      order,
      restaurant,
      subtotal,
      tax,
      total,
      orderNumber: Date.now().toString(), // Generate order number from timestamp
    };

    // Fetch item display names using base item context (single round trip group)
    const uniqueItemIds = Array.from(
      new Set(order.items.map((it) => it.item_id))
    );
    let itemNamesObj: Record<number, string> = {};
    try {
      itemNamesObj = await getItemDisplayNames(uniqueItemIds);
    } catch (e) {
      console.warn(
        "[EMAIL] Failed to compute item display names, falling back to IDs",
        e
      );
    }

    // 3. Send email content
    const emailHtml = await render(
      OrderConfirmationEmail({
        ...templateProps,
        itemNames: itemNamesObj,
      })
    );

    const { data, error } = await resend.emails.send({
      from: "confirmation@zorgotech.com",
>>>>>>> amigos-to-transition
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

// === ORDER TOTAL CALCULATION ===

export async function calculateOrderTotal(order: Order): Promise<number> {
<<<<<<< HEAD

=======
  
>>>>>>> amigos-to-transition
  // create a map of item_id to price
  const itemPriceMap = await getItemPrices(
    order.items.map((item) => item.item_id)
  );

  console.log("Item price map:", itemPriceMap);

  return order.items.reduce((total, item) => {
    // reference the securely calculated price
    const itemPrice = itemPriceMap.get(item.item_id);
    if (!itemPrice) {
      throw new Error(`Item price not found for item_id: ${item.item_id}`);
    }

    // Base item price * quantity
    const itemTotal = itemPrice * item.quantity;

    // Add component costs
    const componentTotal = item.components.reduce((compSum, component) => {
      // Only charge for non-base components that have a price
      if (!component.is_base && component.price_per_serving) {
        return (
          compSum + (component.price_per_serving * component.servings_per_item)
        );
      }
      return compSum;
    }, 0);

    console.log("Item total:", itemTotal);
    console.log("Component total:", componentTotal);
    console.log("Total:", total + itemTotal + componentTotal);

    return total + itemTotal + componentTotal;
  }, 0);
}

export async function getItemPrices(
  itemIds: number[]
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

<<<<<<< HEAD
=======
export async function getItemNames(
  itemIds: number[]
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
  itemIds: number[]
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
    new Set((itemsData || []).map((row: any) => row.base_item_id))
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

>>>>>>> amigos-to-transition
// === STRIPE/PAYMENT OPERATIONS ===

export function calculateApplicationFee(
  amount: number,
  methodId: number
): number {
  // Method IDs: 1=kiosk, 2=pos, 3=online, etc.
  switch (methodId) {
    case 1:
      return 10;
    case 2:
      return Math.floor(0.01 * amount);
    case 3:
      return Math.floor(0.02 * amount); // 2%
    default:
      return Math.floor(0.01 * amount);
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
    // Determine payment method types based on method ID
    let paymentMethodTypes: string[];
    let captureMethod: "automatic" | "manual";

    switch (methodId) {
      case 1: // Kiosk
<<<<<<< HEAD
      case 2: // POS
        paymentMethodTypes = ["card_present"];
        captureMethod = "automatic";
        break;
      case 3: // Online
        paymentMethodTypes = ["card"];
=======
      case 2: // Website
        paymentMethodTypes = ["card"];
        captureMethod = "automatic";
        break;
      case 3: // Pos
        paymentMethodTypes = ["card_present"];
>>>>>>> amigos-to-transition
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
