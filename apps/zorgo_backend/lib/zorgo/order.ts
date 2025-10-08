/**
 * Zorgo-specific order utilities used across multiple applications
 * These functions contain business logic specific to Zorgo's order management
 */

import { addMinutes } from "date-fns";
import type { OrderedItemData, PostData } from "@zorgo/shared";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "./supabaseClient";
import type { Order } from "./types";

// Interface for the new staging cart structure
interface CartItemDataStaging {
  item_id: number;
  item_name: string;
  quantity: number;
  base_price: number; // Price in cents
  comments?: string;
  components: ComponentSelection[];
}

interface ComponentSelection {
  component_id: number;
  component_name: string;
  quantity: number;
  price: number; // Price in cents
}

interface CartDataStaging {
  items: CartItemDataStaging[];
}

export async function createTemporaryOrderStaging(
  supabase: SupabaseClient,
  cart: CartDataStaging,
  locationId: number,
  timeRequested: number,
  promotionId?: number,
  customerInfo?: {
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
  }
): Promise<number> {
  try {
    console.log("[DEBUG] Attempting to insert into public.temporary_orders");
    console.log("[DEBUG] Data to insert:", {
      cart: JSON.stringify(cart).substring(0, 100),
      location_id: locationId,
      time_requested: timeRequested,
      promotion_id: promotionId,
      customer: customerInfo
    });

    const { data, error } = await supabase
      .schema("public")
      .from("temporary_orders")
      .insert([
        {
          cart: cart,
          location_id: locationId,
          time_requested: timeRequested,
          promotion_id: promotionId,
          first_name: customerInfo?.firstName || null,
          last_name: customerInfo?.lastName || null,
          email: customerInfo?.email || null,
          phone: customerInfo?.phone || null,
        },
      ])
      .select("temporary_order_id")
      .single();

    console.log("[DEBUG] Supabase response - data:", data, "error:", error);

    if (error) {
      console.error("Supabase error details:", JSON.stringify(error, null, 2));
      console.error("Error keys:", Object.keys(error));
      console.error("Error code:", error.code);
      console.error("Error message:", error.message);
      console.error("Error details:", error.details);
      console.error("Error hint:", error.hint);
      throw new Error(error.message || error.code || JSON.stringify(error));
    }

    console.log("Temporary order created with ID:", data.temporary_order_id);
    return data.temporary_order_id;
  } catch (err: any) {
    console.error("Supabase insert error:", err);
    throw new Error(`Failed to store temporary order - ${err.message || err}`);
  }
}

export async function fetchAndFormatCartStaging(
  supabase: SupabaseClient,
  id: string
): Promise<{
  cart: CartDataStaging;
  timeRequested: number;
  location: number;
  promotion_id?: number;
  firstName?: string;
  lastName?: string;
  phone?: string;
  email?: string;
}> {
  try {
    console.log("Fetching staging temporary order id:", id);

    let { data, error } = await supabase
      .schema("public")
      .from("temporary_orders")
      .select("*")
      .eq("temporary_order_id", id)
      .limit(1)
      .single();

    if (error) {
      throw new Error(`Error fetching data: ${error.message}`);
    }

    if (!data) {
      throw new Error("No data retrieved from Supabase");
    }

    console.log(`[FETCH_CART_STAGING LOG] Raw database data:`, {
      first_name: data.first_name,
      last_name: data.last_name,
      phone: data.phone,
      email: data.email,
      cart_length: data.cart?.items?.length || 0,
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
      email: data.email || null,
    };

    console.log(`[FETCH_CART_STAGING LOG] Formatted result:`, {
      firstName: formattedResult.firstName,
      lastName: formattedResult.lastName,
      phone: formattedResult.phone,
      email: formattedResult.email,
      cart_length: formattedResult.cart?.items?.length || 0,
    });

    return formattedResult;
  } catch (err) {
    console.error(err);
    throw new Error("Failed to fetch and format cart data");
  }
}

export async function getOrderDetailsStaging(orderId: number): Promise<any> {
  const { data, error } = await supabase
    .schema("public")
    .from("orders")
    .select(
      `
            order_id,
            order_status,
            time_requested,
            time_placed,
            customers (*),
            locations (
                *,
                franchises (*)
            ),
            order_items (
                quantity,
                comments,
                items (*),
                order_item_details (
                    component_id,
                    quantity_servings,
                    price_per_serving_at_order,
                    is_base_component,
                    upcharge_at_order,
                    components (*)
                )
            )
        `
    )
    .eq("order_id", orderId)
    .single();

  if (error) {
    console.error("Error fetching order details:", error);
    throw new Error(`Failed to fetch order details for orderId: ${orderId}`);
  }

  return data;
}

export async function createTemporaryOrder(
  supabase: SupabaseClient,
  cart: OrderedItemData[],
  locationId: number,
  timeRequested: number,
  promotionId?: number
): Promise<number> {
  try {
    const { data, error } = await supabase
      .from("temporary_orders")
      .insert([
        {
          cart: cart,
          location_id: locationId,
          time_requested: timeRequested,
          promotion_id: promotionId,
        },
      ])
      .select("temporary_order_id")
      .single();

    if (error) throw new Error(error.message);

    console.log("Temporary order created with ID:", data.temporary_order_id);
    return data.temporary_order_id;
  } catch (err: any) {
    console.error("Supabase insert error:", err.message);
    throw new Error(`Failed to store temporary order - ${err.message}`);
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

export async function getOrderDetails(orderId: number): Promise<Order> {
  const { data, error } = await supabase
    .from("orders")
    .select(
      `
            order_id,
            order_status,
            time_requested,
            time_placed,
            customers (*),
            locations (
                *,
                franchises (*)
            ),
            order_items (
                quantity,
                comments,
                items (*),
                modified_ordered_items(
                    modifications(*)
                )
            )
        `
    )
    .eq("order_id", orderId)
    .single();

  if (error) {
    console.error("Error fetching order details:", error);
    throw new Error(`Failed to fetch order details for orderId: ${orderId}`);
  }

  // Calculate ready time by adding the requested number of minutes to time_placed
  const readyDate = addMinutes(new Date(data.time_placed), data.time_requested);

  const customerData = Array.isArray(data.customers)
    ? data.customers[0]
    : data.customers;
  const locationData = Array.isArray(data.locations)
    ? data.locations[0]
    : data.locations;
  const franchiseData = locationData?.franchise ?? null;

  // Compute total: (item price + modification price sum) * quantity, summed across items
  const calculatedTotal = data.order_items.reduce((acc: number, item: any) => {
    const baseCents = Math.round((item.items.price || 0) * 100) * item.quantity;
    const modsCentsPerUnit = item.modified_ordered_items.reduce(
      (mAcc: number, mod: any) => mAcc + (mod.modifications.price || 0),
      0
    );
    const modsCents = modsCentsPerUnit * item.quantity;
    return acc + baseCents + modsCents;
  }, 0);

  const mappedOrder: Order = {
    order_id: data.order_id,
    customer: customerData,
    location: locationData,
    franchise: franchiseData,
    orderItems: data.order_items.map((item: any) => ({
      item_id: item.items.item_id,
      name: item.items.name,
      price: item.items.price,
      quantity: item.quantity,
      comments: item.comments,
      modifications: item.modified_ordered_items.map(
        (mod: any) => mod.modifications
      ),
    })),
    readyTime: readyDate.toISOString(),
    total: calculatedTotal,
  };

  return mappedOrder;
}
