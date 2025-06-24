/**
 * Zorgo-specific order utilities used across multiple applications
 * These functions contain business logic specific to Zorgo's order management
 */

import { addMinutes } from "date-fns";
import type { OrderedItemData, PostData } from "@zorgo/shared";
import type { SupabaseClient } from "@supabase/supabase-js";

export async function createTemporaryOrder(
  supabase: SupabaseClient,
  cart: OrderedItemData[],
  locationId: number,
  timeRequested: number,
  promotionId?: number,
  firstName?: string,
  lastName?: string,
  phone?: string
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
          first_name: firstName || null,
          last_name: lastName || null,
          phone: phone || null,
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

    const result = {
      cart: data.cart,
      timeRequested: data.time_requested,
      location: data.location_id,
      promotion_id: data.promotion_id,
      firstName: data.first_name || null,
      lastName: data.last_name || null,
      phone: data.phone || null,
    };

    console.log(`[FETCH_CART LOG] Formatted result:`, {
      firstName: result.firstName,
      lastName: result.lastName,
      phone: result.phone,
      cart_length: result.cart?.length || 0,
    });

    return result;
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
