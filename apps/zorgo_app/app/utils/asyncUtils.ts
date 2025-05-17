import { store } from "../redux/store";
import { CustomerData, Modification, Order, OrderedItem } from "../interfaces";
import { setOldOrders, addNewOrder } from "../redux/slices/orderSlice";
import { useAppSelector } from "../redux/store";
import { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@supabase/supabase-js";
// import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { SupabaseClientOptions } from "@supabase/supabase-js";

const supabaseUrl = "https://dhnpoxorllfdobwftkyb.supabase.co";
const publicKey =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRobnBveG9ybGxmZG9id2Z0a3liIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzkwNTQxMDgsImV4cCI6MjA1NDYzMDEwOH0.zI8PwbgKwijHZ1QmxJqmaPrFvg02w1vOY2Qcs7SddzI";

let supabaseOptions: SupabaseClientOptions<"public"> = {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
};

if (Platform.OS === "android") {
  console.log();
  // supabaseOptions.auth!.storage = {
  //   getItem: SecureStore.getItemAsync,
  //   setItem: SecureStore.setItemAsync,
  //   removeItem: SecureStore.deleteItemAsync,
  // };
} else {
  console.log("web flow, no expo secure store for refresh tokens");
}

export const supabase = createClient(supabaseUrl, publicKey, supabaseOptions);

export const fetchOrderObjects = async (
  params: { orderIds: number[]; isNew: boolean },
  dispatch: any
) => {
  const timeInitialized = store.getState().session.timeInitialized;
  let oldOrdersSet = false;

  if (store.getState().orders.oldOrders.length > 0) {
    oldOrdersSet = true;
  } else {
    oldOrdersSet = false;
  }

  try {
    const { data: ordersData, error: ordersError } = await supabase
      .from("orders")
      .select(
        `
        order_id,
        time_placed,
        time_requested,
        status_id,
        location_id,
        customers (
          customer_id,
          first_name,
          last_name,
          phone_number
        )
      `
      )
      .in("order_id", params.orderIds);
    if (ordersError || !ordersData) {
      throw new Error("Error fetching orders: " + ordersError?.message);
    }

    const { data: orderedItemsData, error: orderedItemsError } = await supabase
      .from("ordered_items")
      .select(
        `
        ordered_item_id,

        order_id,
        comments,
        quantity,
        items (
          item_id,
          name,
          price
        ),
        ordered_item_id,
        modified_ordered_items (
          modification_id,
          modifications (
            modification
            )
        )

      `
      )
      .in("order_id", params.orderIds);
    if (orderedItemsError || !orderedItemsData) {
      throw new Error(
        "Error fetching ordered items: " + orderedItemsError?.message
      );
    }

    const { data: modificationsData, error: modificationsError } =
      await supabase
        .from("modified_ordered_items")
        .select(
          `
          modification_id,
          ordered_item_id,
          modifications(*),
          ordered_items!inner (
            order_id
          )
        `
        )
        .in("ordered_items.order_id", params.orderIds);
    if (modificationsError) {
      console.warn(
        "Error fetching modifications: " + modificationsError.message
      );
    }

    const completeOrders = ordersData.map((orderData: any) => {
      const customer = Array.isArray(orderData.customers)
        ? orderData.customers[0]
        : orderData.customers;

      const orderItems = orderedItemsData
        .filter((item: any) => item.order_id === orderData.order_id)
        .map((item: any) => {
          const itemDetails = Array.isArray(item.items)
            ? item.items[0]
            : item.items;

          const itemModifications = modificationsData
            ?.filter((modification: any) => {
              return item.ordered_item_id === modification.ordered_item_id;
            })
            .map((modification: any): Modification => {
              return {
                modification_id: modification.modification_id,
                modification: modification.modifications.modification,
                price: modification.modifications.price,
              };
            });

          return {
            ordered_item_id: item.ordered_item_id,
            comments: item.comments || null,
            quantity: item.quantity || null,
            name: itemDetails?.name || null,
            price: itemDetails?.price || null,
            item_id: itemDetails?.item_id || null,
            modifications: itemModifications || [],
          } as OrderedItem;
        });

      const customerData: CustomerData = {
        customer_id: orderData.customers.first_name,
        name: `${customer?.first_name || ""} ${customer?.last_name || ""}`.trim(),
        phone_number: orderData.customers.phone_number,
      };

      return {
        order_id: orderData.order_id,
        items: orderItems,
        time_placed: orderData.time_placed,
        time_requested: orderData.time_requested ?? 0,
        location_id: orderData.location_id,
        order_status_id: orderData.status_id,
        customer: customerData,
      } as Order;
    });

    if (params.isNew === true) {
      dispatch(addNewOrder(completeOrders));
    } else {
      dispatch(setOldOrders(completeOrders));
    }

    return completeOrders;
  } catch (error) {
    console.error("Error fetching order objects:", error);
    return [];
  }
};

const testSupabaseConnection = async () => {
  try {
    const { data, error } = await supabase
      .from("your_table_name")
      .select("*")
      .limit(1);

    if (error) {
      console.log("Supabase connection failed:", error.message);
      return false;
    }

    console.log("Supabase connection successful");
    return true;
  } catch (err) {
    console.log("Error testing Supabase connection:", err);
    return false;
  }
};
